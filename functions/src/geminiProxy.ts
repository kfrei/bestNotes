import { onCall, HttpsError } from 'firebase-functions/v2/https';
import {
  DEFAULT_SERVER_PLANS,
  evaluateServerPlanAndAiQuota,
  getAthensDayKey,
  getAthensIsoWeekKey,
  normalizeServerAiUsage,
  resolveServerEffectivePlan,
  type ServerAiUsageSnapshot,
  type ServerPlanLimits,
} from './geminiQuotaAndPlanGuard';
import {
  ALLOWED_CORS_ORIGINS,
  db,
  recordServerFunctionMetric,
} from './shared';

// ============================================================================
// SECURE GEMINI CLOUD PROXY (`geminiGenerateProxy`)
// Keeps shared Gemini API keys strictly on the server (never exposed in client DevTools),
// enforces authentication, model allowlisting, per-UID sliding-window rate limiting,
// and automatic multi-key failover.
// ============================================================================

const GEMINI_MODEL_NAME_RE = /^(?:gemini|gemma)-[a-z0-9.-]{2,64}$/i;
const MAX_PROXY_BODY_CHARS = 5_500_000;
const USER_RATE_WINDOW_MS = 60_000;
const USER_MAX_CALLS_PER_MINUTE = 30;
const OPERATION_DEDUPE_TTL_MS = 4 * 60 * 1000;

let cachedServerGeminiKeys: { expiresAt: number; keys: string[] } | null = null;
let cachedServerPlansMap: { expiresAt: number; map: Map<string, ServerPlanLimits> } | null = null;
let cachedServerSecurityCfg: { expiresAt: number; enforceAppCheck: boolean } | null = null;
const perUidMinuteWindow = new Map<string, { windowStartMs: number; count: number }>();
const chargedOperationKeys = new Map<string, number>();
/** Parallel chunks of one worksheet import share an operationId: only the first in-flight request charges */
const inFlightChargeOps = new Map<string, number>();

async function resolveServerPlansMap(): Promise<Map<string, ServerPlanLimits>> {
  if (cachedServerPlansMap && Date.now() < cachedServerPlansMap.expiresAt) {
    return cachedServerPlansMap.map;
  }
  const map = new Map<string, ServerPlanLimits>();
  for (const [k, defPlan] of Object.entries(DEFAULT_SERVER_PLANS)) {
    map.set(k, { ...defPlan });
  }
  try {
    const snap = await db.collection('app_plans').get();
    snap.forEach((docSnap) => {
      const d = docSnap.data() || {};
      const id = docSnap.id.trim().toLowerCase();
      if (!id) return;
      const base = DEFAULT_SERVER_PLANS[id];
      map.set(id, {
        id,
        name: typeof d.name === 'string' && d.name.trim() ? d.name.trim() : base?.name || id.toUpperCase(),
        isUnlimited: typeof d.isUnlimited === 'boolean' ? d.isUnlimited : Boolean(base?.isUnlimited),
        aiCallsPerDay:
          typeof d.aiCallsPerDay === 'number' ? Math.floor(d.aiCallsPerDay) : (base?.aiCallsPerDay ?? 3),
        aiCallsPerWeek:
          typeof d.aiCallsPerWeek === 'number' ? Math.floor(d.aiCallsPerWeek) : (base?.aiCallsPerWeek ?? 10),
        allowAutoTags:
          typeof d.allowAutoTags === 'boolean' ? d.allowAutoTags : Boolean(base?.allowAutoTags),
      });
    });
  } catch {
    // Fallback to DEFAULT_SERVER_PLANS if transient error
  }
  cachedServerPlansMap = {
    expiresAt: Date.now() + 5 * 60 * 1000,
    map,
  };
  return map;
}

async function resolveServerSecurityConfig(): Promise<{ enforceAppCheck: boolean }> {
  if (process.env.ENFORCE_APP_CHECK === 'true') {
    return { enforceAppCheck: true };
  }
  if (cachedServerSecurityCfg && Date.now() < cachedServerSecurityCfg.expiresAt) {
    return { enforceAppCheck: cachedServerSecurityCfg.enforceAppCheck };
  }
  let enforceAppCheck = false;
  try {
    const secSnap = await db.collection('app_config_private').doc('security').get();
    if (secSnap.exists) {
      enforceAppCheck = Boolean(secSnap.data()?.enforceAppCheck);
    }
  } catch {
    // ignore
  }
  cachedServerSecurityCfg = {
    expiresAt: Date.now() + 5 * 60 * 1000,
    enforceAppCheck,
  };
  return { enforceAppCheck };
}

function isOriginAllowedForProxy(originHeader: string | undefined): boolean {
  if (!originHeader) return true;
  const trimmed = originHeader.trim();
  return ALLOWED_CORS_ORIGINS.some((rule) =>
    typeof rule === 'string' ? rule === trimmed : rule.test(trimmed)
  );
}

function isOperationAlreadyCharged(uid: string, operationId: string): boolean {
  if (!operationId) return false;
  const nowMs = Date.now();
  const key = `${uid}::${operationId}`;
  const exp = chargedOperationKeys.get(key);
  if (exp && exp > nowMs) return true;
  if (exp) chargedOperationKeys.delete(key);
  return false;
}

function markOperationCharged(uid: string, operationId: string): void {
  if (!operationId) return;
  const nowMs = Date.now();
  chargedOperationKeys.set(`${uid}::${operationId}`, nowMs + OPERATION_DEDUPE_TTL_MS);
  if (chargedOperationKeys.size > 1000) {
    for (const [k, exp] of chargedOperationKeys.entries()) {
      if (exp <= nowMs) chargedOperationKeys.delete(k);
    }
  }
}

async function commitServerAiQuotaUsage(
  uid: string,
  userEmail: string,
  operationId: string
): Promise<ServerAiUsageSnapshot> {
  const now = new Date();
  const nowIso = now.toISOString();
  const todayKey = getAthensDayKey(now);
  const weekKey = getAthensIsoWeekKey(now);
  const profileRef = db.collection('user_profiles').doc(uid);

  const updated = await db.runTransaction(async (tx) => {
    const snap = await tx.get(profileRef);
    const data = snap.exists ? snap.data() || {} : null;
    const base = normalizeServerAiUsage(data, now);
    const nextUsage: ServerAiUsageSnapshot = {
      dayKey: todayKey,
      dayCount: base.dayCount + 1,
      weekKey,
      weekCount: base.weekCount + 1,
      totalCount: base.totalCount + 1,
      updatedAt: nowIso,
    };

    if (snap.exists) {
      tx.set(
        profileRef,
        {
          aiDayKey: nextUsage.dayKey,
          aiDayCount: nextUsage.dayCount,
          aiWeekKey: nextUsage.weekKey,
          aiWeekCount: nextUsage.weekCount,
          aiTotalCount: nextUsage.totalCount,
          updatedAt: nowIso,
        },
        { merge: true }
      );
    } else {
      const safeEmail = userEmail.trim() || `${uid}@user.local`;
      const safeName = safeEmail.split('@')[0] || 'Χρήστης';
      tx.set(
        profileRef,
        {
          uid,
          email: safeEmail,
          displayName: safeName,
          createdAt: nowIso,
          lastSeenAt: nowIso,
          notebooksCount: 0,
          totalSizeBytes: 0,
          totalActiveSeconds: 0,
          activeDaysCount: 1,
          avgDailyMinutes: 0,
          planId: 'free',
          aiDayKey: nextUsage.dayKey,
          aiDayCount: nextUsage.dayCount,
          aiWeekKey: nextUsage.weekKey,
          aiWeekCount: nextUsage.weekCount,
          aiTotalCount: nextUsage.totalCount,
          updatedAt: nowIso,
        },
        { merge: true }
      );
    }
    return nextUsage;
  });

  if (operationId) {
    markOperationCharged(uid, operationId);
  }
  return updated;
}

function parseCommaOrNewlineKeys(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  return raw
    .split(/[\n,;]+/)
    .map((k) => k.trim())
    .filter((k) => k.length >= 20 && /^[A-Za-z0-9._-]+$/.test(k));
}

async function resolveServerGeminiApiKeys(): Promise<string[]> {
  if (cachedServerGeminiKeys && Date.now() < cachedServerGeminiKeys.expiresAt) {
    return cachedServerGeminiKeys.keys;
  }

  const collected: string[] = [];
  const seen = new Set<string>();
  const pushKey = (k: string) => {
    if (k && !seen.has(k)) {
      seen.add(k);
      collected.push(k);
    }
  };

  parseCommaOrNewlineKeys(process.env.GEMINI_API_KEYS).forEach(pushKey);
  parseCommaOrNewlineKeys(process.env.GEMINI_API_KEY).forEach(pushKey);

  // 1. Prefer server-only Firestore doc `app_config_private/gemini` (unreadable by all clients per default-deny rules)
  try {
    const privSnap = await db.collection('app_config_private').doc('gemini').get();
    if (privSnap.exists) {
      const d = privSnap.data() || {};
      if (Array.isArray(d.geminiApiKeys)) {
        d.geminiApiKeys.forEach((item: unknown) => parseCommaOrNewlineKeys(item).forEach(pushKey));
      }
      parseCommaOrNewlineKeys(d.geminiApiKey).forEach(pushKey);
    }
  } catch {
    // ignore
  }

  // 2. Fallback to existing Admin config doc `app_config/gemini` during transition
  if (collected.length === 0) {
    try {
      const pubSnap = await db.collection('app_config').doc('gemini').get();
      if (pubSnap.exists) {
        const d = pubSnap.data() || {};
        if (Array.isArray(d.geminiApiKeys)) {
          d.geminiApiKeys.forEach((item: unknown) => parseCommaOrNewlineKeys(item).forEach(pushKey));
        }
        parseCommaOrNewlineKeys(d.geminiApiKey).forEach(pushKey);
      }
    } catch {
      // ignore
    }
  }

  cachedServerGeminiKeys = {
    expiresAt: Date.now() + 5 * 60 * 1000,
    keys: collected,
  };
  return collected;
}

function checkUserProxyRateLimit(uid: string): boolean {
  const nowMs = Date.now();
  const entry = perUidMinuteWindow.get(uid);
  if (!entry || nowMs - entry.windowStartMs >= USER_RATE_WINDOW_MS) {
    perUidMinuteWindow.set(uid, { windowStartMs: nowMs, count: 1 });
    // Opportunistic cleanup so Map never grows unbounded
    if (perUidMinuteWindow.size > 500) {
      for (const [k, v] of perUidMinuteWindow.entries()) {
        if (nowMs - v.windowStartMs >= USER_RATE_WINDOW_MS) {
          perUidMinuteWindow.delete(k);
        }
      }
    }
    return true;
  }
  if (entry.count >= USER_MAX_CALLS_PER_MINUTE) {
    return false;
  }
  entry.count += 1;
  return true;
}

export const geminiGenerateProxy = onCall(
  {
    region: 'europe-west1',
    cors: ALLOWED_CORS_ORIGINS,
    consumeAppCheckToken: false,
    maxInstances: 6,
    timeoutSeconds: 180,
    memory: '512MiB',
  },
  async (request) => {
    const uid = request.auth?.uid;
    const tokenEmail = typeof request.auth?.token?.email === 'string' ? request.auth.token.email : '';
    if (!uid) {
      throw new HttpsError(
        'unauthenticated',
        'Απαιτείται σύνδεση λογαριασμού για χρήση εργαλείων AI.'
      );
    }

    const originHeader = request.rawRequest?.headers?.origin;
    if (!isOriginAllowedForProxy(typeof originHeader === 'string' ? originHeader : undefined)) {
      throw new HttpsError('permission-denied', 'Μη εξουσιοδοτημένο origin αιτήματος.');
    }

    const hasValidAppCheckToken = Boolean(request.app?.appId);
    const { enforceAppCheck } = await resolveServerSecurityConfig();
    if (hasValidAppCheckToken) {
      void recordServerFunctionMetric({ geminiAppCheckVerified: 1 });
    } else {
      void recordServerFunctionMetric({ geminiAppCheckMissing: 1 });
    }

    if (!checkUserProxyRateLimit(uid)) {
      return {
        status: 429,
        ok: false,
        rawText: null,
        error: 'Υπέρβαση ορίου αιτημάτων ανά λεπτό. Δοκίμασε ξανά σε λίγο.',
      };
    }

    const rawModel = String(request.data?.model || '')
      .trim()
      .replace(/^models\//, '');
    if (!GEMINI_MODEL_NAME_RE.test(rawModel)) {
      throw new HttpsError('invalid-argument', 'Μη έγκυρο όνομα μοντέλου Gemini.');
    }

    const feature = typeof request.data?.feature === 'string' ? request.data.feature.trim() : 'ocr';
    const operationId =
      typeof request.data?.operationId === 'string'
        ? request.data.operationId.trim().slice(0, 80)
        : '';

    const contents = request.data?.contents;
    const generationConfig = request.data?.generationConfig;
    if (!Array.isArray(contents) || contents.length === 0) {
      throw new HttpsError('invalid-argument', 'Λείπει το περιεχόμενο (contents) του αιτήματος.');
    }

    const bodyJson = JSON.stringify({
      contents,
      ...(generationConfig && typeof generationConfig === 'object' ? { generationConfig } : {}),
    });
    // Multi-page worksheet vision imports carry up to 6 high-res A4 pages + figure thumbnails
    const maxBodyChars =
      feature === 'worksheet_import'
        ? 9_500_000
        : feature === 'infographic_decompose'
          ? 4_500_000
          : MAX_PROXY_BODY_CHARS;
    if (bodyJson.length > maxBodyChars) {
      throw new HttpsError('invalid-argument', 'Το μέγεθος του αιτήματος υπερβαίνει το επιτρεπτό όριο.');
    }

    // Authoritative Server-Side Plan (`user_profiles/{uid}.planId` + `app_plans/{planId}`) & Daily/Weekly AI Quota Guard
    const [plansMap, profileSnap] = await Promise.all([
      resolveServerPlansMap(),
      db.collection('user_profiles').doc(uid).get(),
    ]);
    const profileData = profileSnap.exists ? profileSnap.data() || {} : {};
    const assignedPlanId =
      typeof profileData.planId === 'string' ? profileData.planId : 'free';
    const profileEmail =
      typeof profileData.email === 'string' ? profileData.email : '';
    const effectivePlan = resolveServerEffectivePlan({
      userEmail: tokenEmail,
      profileEmail,
      assignedPlanId,
      plansMap,
    });
    const currentUsage = normalizeServerAiUsage(profileData);
    const alreadyChargedForOperation = isOperationAlreadyCharged(uid, operationId);
    let skipChargeSiblingInFlight = false;
    if (
      (feature === 'worksheet_import' ||
        feature === 'infographic_decompose' ||
        feature === 'worksheet_generate') &&
      operationId &&
      !alreadyChargedForOperation
    ) {
      const inflightKey = `${uid}::${operationId}`;
      const nowMs = Date.now();
      const exp = inFlightChargeOps.get(inflightKey);
      if (exp && exp > nowMs) {
        skipChargeSiblingInFlight = true;
      } else {
        inFlightChargeOps.set(inflightKey, nowMs + 4 * 60 * 1000);
      }
      if (inFlightChargeOps.size > 1000) {
        for (const [k, e] of inFlightChargeOps.entries()) if (e <= nowMs) inFlightChargeOps.delete(k);
      }
    }

    const quotaDecision = evaluateServerPlanAndAiQuota({
      plan: effectivePlan,
      usage: currentUsage,
      feature,
      alreadyChargedForOperation,
      enforceAppCheck,
      hasValidAppCheckToken,
    });

    if (!quotaDecision.allowed) {
      void recordServerFunctionMetric({ geminiQuotaBlocked: 1 });
      if (quotaDecision.reason === 'app_check') {
        throw new HttpsError(
          'failed-precondition',
          quotaDecision.message || 'Αποτυχία επαλήθευσης App Check.'
        );
      }
      return {
        status: quotaDecision.reason === 'auto_tags' ? 403 : 429,
        ok: false,
        rawText: null,
        quotaError: quotaDecision.reason,
        planId: effectivePlan.id,
        usage: currentUsage,
        limitValue: quotaDecision.limitValue,
        error: quotaDecision.message,
      };
    }

    const keys = await resolveServerGeminiApiKeys();
    if (keys.length === 0) {
      return {
        status: 503,
        ok: false,
        rawText: null,
        error: 'Δεν έχουν ρυθμιστεί server κλειδιά Gemini.',
      };
    }

    let lastStatus = 0;
    let saw402Or403 = false;
    let saw429 = false;
    let brokeOnNonKeyError = false;

    for (let i = 0; i < keys.length; i++) {
      const apiKey = keys[i];
      let upstreamRes: Response;
      try {
        upstreamRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            rawModel
          )}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: bodyJson,
            // Fast interactive OCR keeps a snappy 7.5s cap; structured infographic/animation generation,
            // heavy multi-page worksheet conversion, and infographic decomposition need strong reasoning models.
            signal: AbortSignal.timeout(
              feature === 'worksheet_import'
                ? 160_000
                : feature === 'infographic_decompose'
                  ? 115_000
                  : feature === 'infographic' ||
                      feature === 'ai_animation' ||
                      feature === 'ai_sketch' ||
                      feature === 'worksheet_generate'
                    ? 95_000
                    : 7_500
            ),
          }
        );
      } catch (err) {
        const isTimeout =
          err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        lastStatus = isTimeout ? 504 : 502;
        console.warn('[geminiGenerateProxy] upstream fetch error', {
          model: rawModel,
          keyIdx: i,
          status: lastStatus,
          error: err instanceof Error ? err.message : String(err),
        });
        brokeOnNonKeyError = true;
        break;
      }

      lastStatus = upstreamRes.status;
      if (!upstreamRes.ok) {
        console.warn('[geminiGenerateProxy] upstream non-OK', {
          model: rawModel,
          keyIdx: i,
          status: upstreamRes.status,
        });
      }
      if (upstreamRes.ok) {
        const data = (await upstreamRes.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
        };
        const candidateParts = data?.candidates?.[0]?.content?.parts || [];
        // Concatenate ALL non-thought text parts (long JSON answers can be split across several parts)
        const joinedText = candidateParts
          .filter((p) => typeof p?.text === 'string' && p.text.length > 0 && !p.thought)
          .map((p) => p.text as string)
          .join('');
        const rawText: string | null = joinedText.length > 0 ? joinedText : null;

        // Charge 1 quota unit atomically ONLY on 200 OK (and at most once per logical `operationId`!)
        let latestUsage = currentUsage;
        if (!alreadyChargedForOperation && !skipChargeSiblingInFlight) {
          try {
            latestUsage = await commitServerAiQuotaUsage(
              uid,
              tokenEmail || profileEmail,
              operationId
            );
          } catch {
            // Non-fatal if profile write races
          }
        }

        void recordServerFunctionMetric({ geminiProxyCalls: 1 });
        return {
          status: upstreamRes.status,
          ok: true,
          rawText,
          planId: effectivePlan.id,
          usage: latestUsage,
        };
      }

      if (
        upstreamRes.status === 402 ||
        upstreamRes.status === 429 ||
        upstreamRes.status === 403 ||
        upstreamRes.status === 400
      ) {
        if (upstreamRes.status === 402 || upstreamRes.status === 403) {
          saw402Or403 = true;
        } else if (upstreamRes.status === 429) {
          saw429 = true;
        }
        continue;
      }

      brokeOnNonKeyError = true;
      break;
    }

    const effectiveStatus =
      !brokeOnNonKeyError && saw402Or403
        ? 402
        : !brokeOnNonKeyError && saw429
        ? 429
        : lastStatus || 502;

    void recordServerFunctionMetric({ geminiProxyErrors: 1 });
    if (
      (feature === 'worksheet_import' ||
        feature === 'infographic_decompose' ||
        feature === 'worksheet_generate') &&
      operationId &&
      !skipChargeSiblingInFlight
    ) {
      // Release the in-flight marker so the next model in the client cascade can charge normally
      inFlightChargeOps.delete(`${uid}::${operationId}`);
    }
    return {
      status: effectiveStatus,
      ok: false,
      rawText: null,
    };
  }
);
