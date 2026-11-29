/**
 * Pure & Firestore-Backed Server-Side Plan, AI Quota & App Check Guard (`europe-west1`)
 *
 * Enforces `user_profiles/{uid}.planId` + `app_plans/{planId}` (`aiCallsPerDay`, `aiCallsPerWeek`,
 * `allowAutoTags`, `isUnlimited`) and Firebase App Check BEFORE invoking upstream Gemini models,
 * and atomically commits daily/weekly usage inside a Firestore transaction ONLY on `200 OK`
 * upstream success (deduplicated per logical `operationId` so multi-model cascades never double-charge).
 */

export const ADMIN_EMAIL_LOWER = 'freiderikoskostas@gmail.com';

export type ServerAiFeatureKind =
  | 'ocr'
  | 'math-ocr'
  | 'math-graph'
  | 'code-ocr'
  | 'chem-ocr'
  | 'smart-animate'
  | 'auto-tags';

export interface ServerPlanLimits {
  id: string;
  name: string;
  isUnlimited: boolean;
  aiCallsPerDay: number;
  aiCallsPerWeek: number;
  allowAutoTags: boolean;
}

export interface ServerAiUsageSnapshot {
  dayKey: string;
  dayCount: number;
  weekKey: string;
  weekCount: number;
  totalCount: number;
  updatedAt: string;
}

export type ServerQuotaRejectReason = 'ai_daily' | 'ai_weekly' | 'auto_tags' | 'app_check';

export interface ServerQuotaCheckDecision {
  allowed: boolean;
  alreadyChargedForOperation?: boolean;
  reason?: ServerQuotaRejectReason;
  plan: ServerPlanLimits;
  usage: ServerAiUsageSnapshot;
  limitValue?: number;
  message?: string;
}

export const DEFAULT_SERVER_PLANS: Record<string, ServerPlanLimits> = {
  free: {
    id: 'free',
    name: 'FREE',
    isUnlimited: false,
    aiCallsPerDay: 3,
    aiCallsPerWeek: 10,
    allowAutoTags: false,
  },
  plus: {
    id: 'plus',
    name: 'PLUS',
    isUnlimited: false,
    aiCallsPerDay: 5,
    aiCallsPerWeek: 20,
    allowAutoTags: false,
  },
  ultra: {
    id: 'ultra',
    name: 'ULTRA',
    isUnlimited: true,
    aiCallsPerDay: -1,
    aiCallsPerWeek: -1,
    allowAutoTags: true,
  },
};

export function isServerAdminEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL_LOWER);
}

/**
 * Computes `YYYY-MM-DD` in Greek school timezone (`Europe/Athens`) so daily AI quotas
 * reset reliably at midnight Greek local time regardless of UTC Cloud Function container clock.
 */
export function getAthensDayKey(now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Athens',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to UTC date if Intl timeZone is unavailable
  }
  return now.toISOString().slice(0, 10);
}

/**
 * Computes ISO-8601 week key (`YYYY-Www`, Monday-based) aligned with `Athens` date.
 */
export function getAthensIsoWeekKey(now: Date = new Date()): string {
  const dayKey = getAthensDayKey(now);
  const [yStr, mStr, dStr] = dayKey.split('-');
  const y = Number(yStr) || now.getUTCFullYear();
  const m = (Number(mStr) || now.getUTCMonth() + 1) - 1;
  const d = Number(dStr) || now.getUTCDate();
  const tmp = new Date(Date.UTC(y, m, d));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function normalizeServerAiUsage(
  raw: {
    aiDayKey?: unknown;
    aiDayCount?: unknown;
    aiWeekKey?: unknown;
    aiWeekCount?: unknown;
    aiTotalCount?: unknown;
    updatedAt?: unknown;
  } | null | undefined,
  now: Date = new Date()
): ServerAiUsageSnapshot {
  const todayKey = getAthensDayKey(now);
  const weekKey = getAthensIsoWeekKey(now);
  const dayCount =
    raw && raw.aiDayKey === todayKey && typeof raw.aiDayCount === 'number' && raw.aiDayCount > 0
      ? Math.floor(raw.aiDayCount)
      : 0;
  const weekCount =
    raw && raw.aiWeekKey === weekKey && typeof raw.aiWeekCount === 'number' && raw.aiWeekCount > 0
      ? Math.floor(raw.aiWeekCount)
      : 0;
  const totalCount =
    raw && typeof raw.aiTotalCount === 'number' && raw.aiTotalCount > 0
      ? Math.floor(raw.aiTotalCount)
      : Math.max(dayCount, weekCount);

  return {
    dayKey: todayKey,
    dayCount,
    weekKey,
    weekCount,
    totalCount,
    updatedAt: typeof raw?.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : now.toISOString(),
  };
}

export function resolveServerEffectivePlan(params: {
  userEmail?: string | null;
  profileEmail?: string | null;
  assignedPlanId?: string | null;
  plansMap: Map<string, ServerPlanLimits>;
}): ServerPlanLimits {
  if (isServerAdminEmail(params.userEmail) || isServerAdminEmail(params.profileEmail)) {
    return params.plansMap.get('ultra') || DEFAULT_SERVER_PLANS.ultra;
  }
  const cleanId = (params.assignedPlanId || 'free').trim().toLowerCase();
  return (
    params.plansMap.get(cleanId) ||
    DEFAULT_SERVER_PLANS[cleanId] ||
    params.plansMap.get('free') ||
    DEFAULT_SERVER_PLANS.free
  );
}

/**
 * Pure server-side decision function (100% unit-testable without Firestore mocks).
 */
export function evaluateServerPlanAndAiQuota(params: {
  plan: ServerPlanLimits;
  usage: ServerAiUsageSnapshot;
  feature?: string | null;
  alreadyChargedForOperation?: boolean;
  enforceAppCheck?: boolean;
  hasValidAppCheckToken?: boolean;
}): ServerQuotaCheckDecision {
  const {
    plan,
    usage,
    feature,
    alreadyChargedForOperation = false,
    enforceAppCheck = false,
    hasValidAppCheckToken = false,
  } = params;

  if (enforceAppCheck && !hasValidAppCheckToken) {
    return {
      allowed: false,
      reason: 'app_check',
      plan,
      usage,
      message: 'Αποτυχία επαλήθευσης App Check της εφαρμογής.',
    };
  }

  if (feature === 'auto-tags' && !plan.isUnlimited && !plan.allowAutoTags) {
    return {
      allowed: false,
      reason: 'auto_tags',
      plan,
      usage,
      message: `Η αυτόματη εξαγωγή #tags απαιτεί πλάνο ULTRA (τρέχον πλάνο: ${plan.name}).`,
    };
  }

  // If this exact logical user operation already paid its 1 quota unit on an earlier model attempt
  // in the same cascade, allow fallback model attempts without double-charging!
  if (alreadyChargedForOperation || plan.isUnlimited) {
    return {
      allowed: true,
      alreadyChargedForOperation,
      plan,
      usage,
    };
  }

  const maxDay = plan.aiCallsPerDay;
  if (maxDay === 0 || (maxDay > 0 && usage.dayCount >= maxDay)) {
    return {
      allowed: false,
      reason: 'ai_daily',
      plan,
      usage,
      limitValue: maxDay,
      message: `Έφτασες το ημερήσιο όριο AI του πλάνου ${plan.name} (${usage.dayCount}/${maxDay} σήμερα).`,
    };
  }

  const maxWeek = plan.aiCallsPerWeek;
  if (maxWeek === 0 || (maxWeek > 0 && usage.weekCount >= maxWeek)) {
    return {
      allowed: false,
      reason: 'ai_weekly',
      plan,
      usage,
      limitValue: maxWeek,
      message: `Έφτασες το εβδομαδιαίο όριο AI του πλάνου ${plan.name} (${usage.weekCount}/${maxWeek} αυτή την εβδομάδα).`,
    };
  }

  return {
    allowed: true,
    alreadyChargedForOperation: false,
    plan,
    usage,
  };
}
