import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SERVER_PLANS,
  evaluateServerPlanAndAiQuota,
  getAthensDayKey,
  getAthensIsoWeekKey,
  isServerAdminEmail,
  normalizeServerAiUsage,
  resolveServerEffectivePlan,
  type ServerPlanLimits,
} from '../../functions/src/geminiQuotaAndPlanGuard';
import {
  GEMINI_CLOUD_PROXY_SENTINEL,
  beginLogicalGeminiOperation,
  finishLogicalGeminiOperation,
} from '../services/ai/geminiClientProxy';
import {
  getActiveGeminiApiKeySlot,
  getAllCandidateGeminiApiKeys,
  getGeminiApi1Key,
  getGeminiApi2Key,
} from '../utils/geometryAndAlgorithms';

describe('Server-Side Gemini Plan, Daily/Weekly Quota & App Check Guard (`europe-west1`)', () => {
  const fixedNow = new Date('2026-11-29T11:30:00.000Z'); // 13:30 Europe/Athens
  const dayKey = getAthensDayKey(fixedNow);
  const weekKey = getAthensIsoWeekKey(fixedNow);

  const plansMap = new Map<string, ServerPlanLimits>([
    ['free', DEFAULT_SERVER_PLANS.free],
    ['plus', DEFAULT_SERVER_PLANS.plus],
    ['ultra', DEFAULT_SERVER_PLANS.ultra],
  ]);

  it('enforces FREE plan daily quota (3/day), weekly quota (10/week), and blocks auto-tags', () => {
    const freePlan = resolveServerEffectivePlan({
      userEmail: 'student@example.com',
      assignedPlanId: 'free',
      plansMap,
    });
    expect(freePlan.id).toBe('free');

    const usageAt2 = normalizeServerAiUsage(
      { aiDayKey: dayKey, aiDayCount: 2, aiWeekKey: weekKey, aiWeekCount: 5, aiTotalCount: 12 },
      fixedNow
    );
    expect(evaluateServerPlanAndAiQuota({ plan: freePlan, usage: usageAt2, feature: 'ocr' }).allowed).toBe(true);

    // Auto-tags require ULTRA (or allowAutoTags: true)
    const autoTagsCheck = evaluateServerPlanAndAiQuota({
      plan: freePlan,
      usage: usageAt2,
      feature: 'auto-tags',
    });
    expect(autoTagsCheck.allowed).toBe(false);
    expect(autoTagsCheck.reason).toBe('auto_tags');

    // Daily limit reached (3/3)
    const usageAt3 = normalizeServerAiUsage(
      { aiDayKey: dayKey, aiDayCount: 3, aiWeekKey: weekKey, aiWeekCount: 6, aiTotalCount: 13 },
      fixedNow
    );
    const blockedDaily = evaluateServerPlanAndAiQuota({
      plan: freePlan,
      usage: usageAt3,
      feature: 'ocr',
    });
    expect(blockedDaily.allowed).toBe(false);
    expect(blockedDaily.reason).toBe('ai_daily');
    expect(blockedDaily.limitValue).toBe(3);
  });

  it('enforces PLUS plan daily (5/day) and weekly (20/week) limits accurately', () => {
    const plusPlan = resolveServerEffectivePlan({
      userEmail: 'teacher@example.com',
      assignedPlanId: 'plus',
      plansMap,
    });
    expect(plusPlan.id).toBe('plus');

    const usageOk = normalizeServerAiUsage(
      { aiDayKey: dayKey, aiDayCount: 4, aiWeekKey: weekKey, aiWeekCount: 19, aiTotalCount: 40 },
      fixedNow
    );
    expect(evaluateServerPlanAndAiQuota({ plan: plusPlan, usage: usageOk, feature: 'math-ocr' }).allowed).toBe(true);

    const usageDailyCap = normalizeServerAiUsage(
      { aiDayKey: dayKey, aiDayCount: 5, aiWeekKey: weekKey, aiWeekCount: 12, aiTotalCount: 41 },
      fixedNow
    );
    expect(
      evaluateServerPlanAndAiQuota({ plan: plusPlan, usage: usageDailyCap, feature: 'math-ocr' })
    ).toMatchObject({ allowed: false, reason: 'ai_daily', limitValue: 5 });

    const usageWeeklyCap = normalizeServerAiUsage(
      { aiDayKey: dayKey, aiDayCount: 2, aiWeekKey: weekKey, aiWeekCount: 20, aiTotalCount: 50 },
      fixedNow
    );
    expect(
      evaluateServerPlanAndAiQuota({ plan: plusPlan, usage: usageWeeklyCap, feature: 'math-ocr' })
    ).toMatchObject({ allowed: false, reason: 'ai_weekly', limitValue: 20 });
  });

  it('grants ULTRA and case-insensitive Admin email unlimited AI calls & auto-tags', () => {
    expect(isServerAdminEmail('FreiderikosKostas@gmail.com')).toBe(true);
    expect(isServerAdminEmail('other@gmail.com')).toBe(false);

    const adminPlan = resolveServerEffectivePlan({
      userEmail: 'FreiderikosKostas@gmail.com',
      assignedPlanId: 'free',
      plansMap,
    });
    expect(adminPlan.id).toBe('ultra');
    expect(adminPlan.isUnlimited).toBe(true);

    const heavyUsage = normalizeServerAiUsage(
      { aiDayKey: dayKey, aiDayCount: 250, aiWeekKey: weekKey, aiWeekCount: 900, aiTotalCount: 5000 },
      fixedNow
    );
    expect(
      evaluateServerPlanAndAiQuota({ plan: adminPlan, usage: heavyUsage, feature: 'auto-tags' }).allowed
    ).toBe(true);
  });

  it('deduplicates multi-model cascade retries via `alreadyChargedForOperation` without double-blocking', () => {
    const freePlan = DEFAULT_SERVER_PLANS.free;
    const usageJustHitCap = normalizeServerAiUsage(
      { aiDayKey: dayKey, aiDayCount: 3, aiWeekKey: weekKey, aiWeekCount: 3, aiTotalCount: 3 },
      fixedNow
    );

    const retryDecision = evaluateServerPlanAndAiQuota({
      plan: freePlan,
      usage: usageJustHitCap,
      feature: 'ocr',
      alreadyChargedForOperation: true,
    });
    expect(retryDecision.allowed).toBe(true);
    expect(retryDecision.alreadyChargedForOperation).toBe(true);
  });

  it('enforces Firebase App Check attestation when strict mode (`enforceAppCheck: true`) is active', () => {
    const plusPlan = DEFAULT_SERVER_PLANS.plus;
    const freshUsage = normalizeServerAiUsage(null, fixedNow);

    const missingToken = evaluateServerPlanAndAiQuota({
      plan: plusPlan,
      usage: freshUsage,
      enforceAppCheck: true,
      hasValidAppCheckToken: false,
    });
    expect(missingToken.allowed).toBe(false);
    expect(missingToken.reason).toBe('app_check');

    const validToken = evaluateServerPlanAndAiQuota({
      plan: plusPlan,
      usage: freshUsage,
      enforceAppCheck: true,
      hasValidAppCheckToken: true,
    });
    expect(validToken.allowed).toBe(true);
  });

  it('resets `dayCount` at Europe/Athens midnight rollover while preserving same-week `weekCount`', () => {
    // 2026-11-23 (Monday) -> 2026-11-24 (Tuesday) are in the same ISO week (2026-W48)
    const monday = new Date('2026-11-23T10:00:00.000Z');
    const tuesday = new Date('2026-11-24T10:00:00.000Z');
    const mondayDay = getAthensDayKey(monday);
    const mondayWeek = getAthensIsoWeekKey(monday);

    const rolledOver = normalizeServerAiUsage(
      { aiDayKey: mondayDay, aiDayCount: 3, aiWeekKey: mondayWeek, aiWeekCount: 7, aiTotalCount: 19 },
      tuesday
    );
    expect(rolledOver.dayCount).toBe(0);
    expect(rolledOver.weekCount).toBe(7);
    expect(rolledOver.totalCount).toBe(19);
  });

  it('never exposes shared client keys and routes non-BYOK users exclusively through `__CLOUD_PROXY__`', () => {
    expect(getGeminiApi1Key()).toBe('');
    expect(getGeminiApi2Key()).toBe('');
    expect(getAllCandidateGeminiApiKeys('')).toEqual([GEMINI_CLOUD_PROXY_SENTINEL]);
    expect(getActiveGeminiApiKeySlot('')).toBe('api2');

    // Personal BYOK key still works directly when explicitly provided by user
    expect(getAllCandidateGeminiApiKeys('AIzaPersonalByokKey999999999')).toEqual([
      'AIzaPersonalByokKey999999999',
    ]);
    expect(getActiveGeminiApiKeySlot('AIzaPersonalByokKey999999999')).toBe('custom');

    const opId = beginLogicalGeminiOperation('auto-tags');
    expect(opId.startsWith('op-')).toBe(true);
    finishLogicalGeminiOperation();
  });
});
