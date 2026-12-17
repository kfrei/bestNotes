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
import { ALLOWED_CORS_ORIGINS, db } from './shared';

// ============================================================================
// CLOUDFLARE WORKERS AI — FREE-TIER SKETCH IMAGE PROXY (`aiSketchImageProxy`)
// Calls `@cf/black-forest-labs/flux-1-schnell` using Cloudflare's generous
// 10,000 free Neurons/day tier while keeping credentials strictly server-side,
// enforcing Firebase Auth + per-plan AI quota (1 logical unit per 2-variant
// generation), and returning a clean non-OK status if daily neurons run out
// so the client seamlessly falls back to free Gemini multimodal SVG sketches.
// ============================================================================

const CF_FLUX_MODEL = '@cf/black-forest-labs/flux-1-schnell';
const USER_RATE_WINDOW_MS = 60_000;
const USER_MAX_CALLS_PER_MINUTE = 10;

const EXPLAINBOARDS_SKETCH_STYLE_SUFFIX =
  'hand-drawn educational textbook illustration, warm dark brown ink outlines, soft watercolor and colored pencil shading, clean scientific clarity, centered, isolated on pure solid #ffffff white background, generous white margin, no frame, no border, no text, no letters, no numbers, no watermark';

function resolveAllServerGeminiKeys(): string[] {
  const raw = (process.env.GEMINI_API_KEYS || '').trim();
  if (!raw) return [];
  return raw
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.startsWith('AIza'));
}

/**
 * Translates a Greek (or English) school keyword/description into 2 vivid, concrete English
 * visual descriptions for FLUX.1 schnell (tries all server Gemini keys so Greek NEVER leaks raw to FLUX).
 */
async function buildTwoEnglishSketchPrompts(
  query: string,
  locale: 'el' | 'en'
): Promise<string[] | null> {
  const cleanQ = query.trim().slice(0, 140);
  const isAlreadyAscii = /^[\x20-\x7E]+$/.test(cleanQ);
  const asciiFallback = [
    `Iconic 3/4 single-object educational view of ${cleanQ}, ${EXPLAINBOARDS_SKETCH_STYLE_SUFFIX}`,
    `Complementary cross-section or detailed specimen view of ${cleanQ}, ${EXPLAINBOARDS_SKETCH_STYLE_SUFFIX}`,
  ];

  const geminiKeys = resolveAllServerGeminiKeys();
  if (geminiKeys.length === 0) return isAlreadyAscii ? asciiFallback : null;

  const prompt = `Translate and visualize the ${locale === 'el' ? 'Greek' : 'English'} school/science topic "${cleanQ}" as 2 concrete, unmistakable English visual scenes for an illustrator (NO text/letters inside the drawing).
Describe the EXACT physical objects a student should see! For example, for "Δυσδιάλυτο Άλας" (insoluble salt), describe a clear glass beaker of water with white salt precipitate crystals settled at the bottom (v1) and a conical flask with a dropper forming white precipitate (v2).
Variant 1 (v1): iconic single-object 3/4 view (14-24 words in English).
Variant 2 (v2): complementary perspective, lab setup, cross-section or natural scene (14-24 words in English).
Return ONLY raw JSON: {"v1":"...","v2":"..."}`;

  for (const geminiKey of geminiKeys) {
    for (const model of ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-flash-lite-preview']) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
            geminiKey
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(9_000),
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.35,
                responseMimeType: 'application/json',
                maxOutputTokens: 320,
              },
            }),
          }
        );
        if (!res.ok) continue;
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
        };
        const rawText = (json?.candidates?.[0]?.content?.parts || [])
          .filter((p) => typeof p?.text === 'string' && !p.thought)
          .map((p) => p.text as string)
          .join('')
          .trim();
        const first = rawText.indexOf('{');
        const last = rawText.lastIndexOf('}');
        if (first >= 0 && last > first) {
          const parsed = JSON.parse(rawText.slice(first, last + 1)) as { v1?: string; v2?: string };
          const v1 = typeof parsed?.v1 === 'string' ? parsed.v1.trim() : '';
          const v2 = typeof parsed?.v2 === 'string' ? parsed.v2.trim() : '';
          if (v1 && v2 && /^[\x20-\x7E\u2013\u2014\u2018\u2019\u201c\u201d]+$/.test(v1)) {
            return [
              `${v1}, ${EXPLAINBOARDS_SKETCH_STYLE_SUFFIX}`,
              `${v2}, ${EXPLAINBOARDS_SKETCH_STYLE_SUFFIX}`,
            ];
          }
        }
      } catch {
        continue;
      }
    }
  }
  // Never send untranslated Greek to FLUX (produces unrelated gibberish) — let client fall back cleanly to SVG!
  return isAlreadyAscii ? asciiFallback : null;
}

const perUidWindow = new Map<string, { windowStartMs: number; count: number }>();
let cachedPlansMap: { expiresAt: number; map: Map<string, ServerPlanLimits> } | null = null;

async function resolvePlansMap(): Promise<Map<string, ServerPlanLimits>> {
  if (cachedPlansMap && Date.now() < cachedPlansMap.expiresAt) {
    return cachedPlansMap.map;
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
        name:
          typeof d.name === 'string' && d.name.trim()
            ? d.name.trim()
            : base?.name || id.toUpperCase(),
        isUnlimited:
          typeof d.isUnlimited === 'boolean' ? d.isUnlimited : Boolean(base?.isUnlimited),
        aiCallsPerDay:
          typeof d.aiCallsPerDay === 'number'
            ? Math.floor(d.aiCallsPerDay)
            : (base?.aiCallsPerDay ?? 3),
        aiCallsPerWeek:
          typeof d.aiCallsPerWeek === 'number'
            ? Math.floor(d.aiCallsPerWeek)
            : (base?.aiCallsPerWeek ?? 10),
        allowAutoTags:
          typeof d.allowAutoTags === 'boolean' ? d.allowAutoTags : Boolean(base?.allowAutoTags),
      });
    });
  } catch {
    // Fallback to DEFAULT_SERVER_PLANS
  }
  cachedPlansMap = { expiresAt: Date.now() + 5 * 60 * 1000, map };
  return map;
}

function checkRateLimit(uid: string): boolean {
  const nowMs = Date.now();
  const entry = perUidWindow.get(uid);
  if (!entry || nowMs - entry.windowStartMs >= USER_RATE_WINDOW_MS) {
    perUidWindow.set(uid, { windowStartMs: nowMs, count: 1 });
    if (perUidWindow.size > 400) {
      for (const [k, v] of perUidWindow.entries()) {
        if (nowMs - v.windowStartMs >= USER_RATE_WINDOW_MS) perUidWindow.delete(k);
      }
    }
    return true;
  }
  if (entry.count >= USER_MAX_CALLS_PER_MINUTE) return false;
  entry.count += 1;
  return true;
}

async function commitAiQuotaUsage(
  uid: string,
  email: string
): Promise<ServerAiUsageSnapshot> {
  const now = new Date();
  const nowIso = now.toISOString();
  const dayKey = getAthensDayKey(now);
  const weekKey = getAthensIsoWeekKey(now);
  const ref = db.collection('user_profiles').doc(uid);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() || {} : null;
    const cur = normalizeServerAiUsage(data, now);
    const next: ServerAiUsageSnapshot = {
      dayKey,
      dayCount: cur.dayCount + 1,
      weekKey,
      weekCount: cur.weekCount + 1,
      totalCount: cur.totalCount + 1,
      updatedAt: nowIso,
    };
    tx.set(
      ref,
      {
        aiDayKey: next.dayKey,
        aiDayCount: next.dayCount,
        aiWeekKey: next.weekKey,
        aiWeekCount: next.weekCount,
        aiTotalCount: next.totalCount,
        ...(email && !data?.email ? { email } : {}),
        updatedAt: nowIso,
      },
      { merge: true }
    );
    return next;
  });
}

async function runSingleFluxImage(
  accountId: string,
  apiToken: string,
  prompt: string,
  steps: number
): Promise<{ ok: boolean; status: number; dataUrl?: string }> {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
      accountId
    )}/ai/run/${CF_FLUX_MODEL}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({ prompt, steps }),
    }
  );
  if (!res.ok) {
    return { ok: false, status: res.status };
  }
  const json = (await res.json()) as { result?: { image?: string } };
  const b64 = json?.result?.image;
  if (!b64 || typeof b64 !== 'string') {
    return { ok: false, status: 502 };
  }
  return { ok: true, status: 200, dataUrl: `data:image/jpeg;base64,${b64}` };
}

export const aiSketchImageProxy = onCall(
  {
    region: 'europe-west1',
    cors: ALLOWED_CORS_ORIGINS,
    consumeAppCheckToken: false,
    maxInstances: 6,
    timeoutSeconds: 60,
    memory: '256MiB',
  },
  async (request) => {
    const uid = request.auth?.uid;
    const tokenEmail =
      typeof request.auth?.token?.email === 'string' ? request.auth.token.email : '';
    if (!uid) {
      throw new HttpsError(
        'unauthenticated',
        'Απαιτείται σύνδεση λογαριασμού για δημιουργία AI σκίτσων.'
      );
    }

    if (!checkRateLimit(uid)) {
      return {
        status: 429,
        ok: false,
        images: [] as string[],
        error: 'Υπέρβαση ορίου αιτημάτων ανά λεπτό. Δοκίμασε ξανά σε λίγο.',
      };
    }

    const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
    const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
    if (!accountId || !apiToken) {
      return {
        status: 503,
        ok: false,
        images: [] as string[],
        error: 'Cloudflare Workers AI is not configured.',
      };
    }

    const rawQuery = typeof request.data?.query === 'string' ? request.data.query.trim().slice(0, 140) : '';
    const locale: 'el' | 'en' = request.data?.locale === 'en' ? 'en' : 'el';
    const rawPrompts: unknown[] = Array.isArray(request.data?.prompts)
      ? request.data.prompts
      : typeof request.data?.prompt === 'string'
        ? [request.data.prompt]
        : [];
    let prompts = rawPrompts
      .filter((p): p is string => typeof p === 'string' && p.trim().length >= 3)
      .map((p) => p.trim().slice(0, 700))
      .slice(0, 2);

    if (prompts.length === 0 && rawQuery.length < 2) {
      throw new HttpsError('invalid-argument', 'Λείπει η περιγραφή (query/prompt) του σκίτσου.');
    }

    const stepsRaw = Number(request.data?.steps);
    const steps = Number.isFinite(stepsRaw)
      ? Math.max(4, Math.min(8, Math.round(stepsRaw)))
      : 6;

    // Server-side plan & daily/weekly AI quota check
    const [plansMap, profileSnap] = await Promise.all([
      resolvePlansMap(),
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
    const quotaDecision = evaluateServerPlanAndAiQuota({
      plan: effectivePlan,
      usage: currentUsage,
      feature: 'ai_sketch',
      alreadyChargedForOperation: false,
      enforceAppCheck: false,
      hasValidAppCheckToken: Boolean(request.app?.appId),
    });

    if (!quotaDecision.allowed) {
      return {
        status: 429,
        ok: false,
        images: [] as string[],
        quotaError: quotaDecision.reason,
        planId: effectivePlan.id,
        usage: currentUsage,
        limitValue: quotaDecision.limitValue,
        error: quotaDecision.message,
      };
    }

    // Translate Greek/short topic into 2 art-directed English textbook sketch prompts (0 extra quota!)
    if (prompts.length === 0 && rawQuery) {
      const translated = await buildTwoEnglishSketchPrompts(rawQuery, locale);
      if (!translated || translated.length === 0) {
        return {
          status: 503,
          ok: false,
          images: [] as string[],
          error: 'Translation unavailable; falling back to native Greek SVG engine.',
        };
      }
      prompts = translated;
    }

    // Generate 2 variants sequentially (avoids Cloudflare Free-Tier concurrent 429 drops so BOTH images always return!)
    const images: string[] = [];
    let lastErrStatus = 502;
    for (const p of prompts) {
      const r = await runSingleFluxImage(accountId, apiToken, p, steps).catch(() => ({
        ok: false,
        status: 502,
        dataUrl: undefined,
      }));
      if (r.ok && r.dataUrl) {
        images.push(r.dataUrl);
      } else {
        lastErrStatus = r.status;
      }
    }

    if (images.length === 0) {
      return {
        status: lastErrStatus,
        ok: false,
        images: [] as string[],
        error: 'Cloudflare Workers AI unavailable or daily free neurons exhausted.',
      };
    }

    // Charge 1 logical AI quota unit per 2-variant sketch generation
    let latestUsage = currentUsage;
    try {
      latestUsage = await commitAiQuotaUsage(uid, tokenEmail || profileEmail);
    } catch (err) {
      console.warn('[aiSketchImageProxy] failed to commit quota usage:', err);
    }

    return {
      status: 200,
      ok: true,
      images,
      planId: effectivePlan.id,
      usage: latestUsage,
      limitValue: effectivePlan.isUnlimited ? -1 : effectivePlan.aiCallsPerDay,
    };
  }
);
