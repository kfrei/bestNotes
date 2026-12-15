/**
 * Client-side wrapper & pure validators for the secure `geminiGenerateProxy` Cloud Function (`europe-west1`).
 * Routes all non-BYOK Gemini calls (`FREE`, `PLUS`, `ULTRA`, `Admin`) through `europe-west1` with:
 * - Zero shared API keys in browser bundle or DevTools Network tab,
 * - Automatic Firebase App Check attestation header (via `firebase/functions` + `firebase/app-check`),
 * - Logical `operationId` deduplication across 7-model cascades so 1 user click charges at most 1 daily quota unit,
 * - Real-time client sync of authoritative server `user_profiles/{uid}` daily/weekly AI usage counters.
 */

import { writeLocalAiUsage } from '../../features/plans/plansService';
import type { UserAiUsage } from '../../features/plans/types';

export const GEMINI_CLOUD_PROXY_SENTINEL = '__CLOUD_PROXY__';
export const USER_BYOK_GEMINI_STORAGE_KEY = 'bestnotes_user_byok_gemini_key';

export type GeminiApiKeySlot = 'api1' | 'api2' | 'custom' | 'none';

export function readStoredUserByokGeminiKey(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return (window.localStorage.getItem(USER_BYOK_GEMINI_STORAGE_KEY) || '').trim();
    }
  } catch {
    // ignore localStorage read errors
  }
  return '';
}

export function getActiveGeminiApiKeySlot(customKey?: string): GeminiApiKeySlot {
  const trimmedCustom = (customKey ?? readStoredUserByokGeminiKey()).trim();
  if (trimmedCustom && trimmedCustom !== GEMINI_CLOUD_PROXY_SENTINEL) return 'custom';
  return 'api2';
}

const ALLOWED_GEMINI_MODEL_RE = /^gemini-[a-z0-9.-]{2,64}$/i;

export interface GeminiProxyRequestPayload {
  model: string;
  contents: unknown[];
  generationConfig?: Record<string, unknown>;
  feature?: string;
  operationId?: string;
  /** Client-side only: callable timeout in ms (defaults to 18s for fast OCR; heavy worksheet imports pass ~170s) */
  timeoutMs?: number;
}

export interface GeminiProxyResponsePayload {
  status: number;
  ok: boolean;
  rawText: string | null;
  quotaError?: 'ai_daily' | 'ai_weekly' | 'auto_tags' | 'app_check';
  planId?: string;
  usage?: UserAiUsage;
  limitValue?: number;
  error?: string;
}

let currentLogicalOperation: {
  id: string;
  feature: string;
  expiresAtMs: number;
} | null = null;

/**
 * Starts (or refreshes) a short-lived logical AI operation context so multi-model
 * fallback attempts within the same user click share one `operationId` on the server.
 */
export function beginLogicalGeminiOperation(feature = 'ocr'): string {
  const id = `op-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  currentLogicalOperation = {
    id,
    feature,
    expiresAtMs: Date.now() + 25_000,
  };
  return id;
}

function resolveActiveLogicalOperation(explicitFeature?: string, explicitOpId?: string): {
  feature: string;
  operationId: string;
} {
  if (explicitOpId) {
    return {
      feature: explicitFeature || currentLogicalOperation?.feature || 'ocr',
      operationId: explicitOpId,
    };
  }
  const nowMs = Date.now();
  if (!currentLogicalOperation || nowMs > currentLogicalOperation.expiresAtMs) {
    const id = beginLogicalGeminiOperation(explicitFeature || 'ocr');
    return { feature: explicitFeature || 'ocr', operationId: id };
  }
  return {
    feature: explicitFeature || currentLogicalOperation.feature,
    operationId: currentLogicalOperation.id,
  };
}

/**
 * Clears the current logical operation once a cascade finishes so the next click gets a fresh `operationId`.
 */
export function finishLogicalGeminiOperation(): void {
  currentLogicalOperation = null;
}

/**
 * Pure helper: normalizes and validates a Gemini model identifier before calling the Cloud Proxy.
 */
export function sanitizeGeminiProxyModelName(rawModel: string): string | null {
  const cleaned = String(rawModel || '')
    .trim()
    .replace(/^models\//, '');
  return ALLOWED_GEMINI_MODEL_RE.test(cleaned) ? cleaned : null;
}

/**
 * Pure helper: separates real client-side BYOK API keys from empty strings and the `__CLOUD_PROXY__` sentinel.
 */
export function partitionClientGeminiKeys(
  rawInput: string | string[] | null | undefined
): { directKeys: string[]; shouldFallbackToProxy: boolean } {
  const arr = Array.isArray(rawInput) ? rawInput : rawInput ? [rawInput] : [];
  let explicitProxyRequested = false;
  const directKeys: string[] = [];

  for (const item of arr) {
    const trimmed = String(item || '').trim();
    if (!trimmed) continue;
    if (trimmed === GEMINI_CLOUD_PROXY_SENTINEL) {
      explicitProxyRequested = true;
      continue;
    }
    directKeys.push(trimmed);
  }

  return {
    directKeys,
    shouldFallbackToProxy: explicitProxyRequested || directKeys.length === 0,
  };
}

/**
 * Invokes `geminiGenerateProxy` in `europe-west1` (lazily importing `firebase` instance only when needed).
 */
export async function callGeminiViaCloudProxy(
  payload: GeminiProxyRequestPayload
): Promise<GeminiProxyResponsePayload> {
  const cleanModel = sanitizeGeminiProxyModelName(payload.model);
  if (!cleanModel || !Array.isArray(payload.contents) || payload.contents.length === 0) {
    return { status: 400, ok: false, rawText: null, error: 'Invalid Gemini proxy request' };
  }

  const { feature, operationId } = resolveActiveLogicalOperation(
    payload.feature,
    payload.operationId
  );

  try {
    const { auth, cloudFunctions, httpsCallable } = await import('../../firebase');
    const user = auth.currentUser;
    if (!user) {
      return { status: 401, ok: false, rawText: null };
    }
    const callable = httpsCallable<GeminiProxyRequestPayload, GeminiProxyResponsePayload>(
      cloudFunctions,
      'geminiGenerateProxy',
      { timeout: Math.max(8_000, Math.min(180_000, payload.timeoutMs ?? 18_000)) }
    );
    const res = await callable({
      model: cleanModel,
      contents: payload.contents,
      generationConfig: payload.generationConfig,
      feature,
      operationId,
    });
    const data = res.data;
    if (data && typeof data.status === 'number') {
      if (data.usage && typeof data.usage.dayCount === 'number') {
        writeLocalAiUsage(user.uid, data.usage);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('explainboards:server-ai-usage', { detail: data.usage })
          );
        }
      }
      if (data.ok) {
        finishLogicalGeminiOperation();
      }
      return {
        status: data.status,
        ok: Boolean(data.ok),
        rawText: typeof data.rawText === 'string' ? data.rawText : null,
        quotaError: data.quotaError,
        planId: data.planId,
        usage: data.usage,
        limitValue: data.limitValue,
        error: data.error,
      };
    }
    return { status: 502, ok: false, rawText: null };
  } catch (err: any) {
    const code = String(err?.code || '');
    if (code.includes('unauthenticated')) {
      return { status: 401, ok: false, rawText: null };
    }
    if (code.includes('failed-precondition')) {
      return {
        status: 412,
        ok: false,
        rawText: null,
        quotaError: 'app_check',
        error: err?.message,
      };
    }
    if (code.includes('resource-exhausted')) {
      return { status: 429, ok: false, rawText: null };
    }
    if (code.includes('deadline-exceeded')) {
      return { status: 504, ok: false, rawText: null, error: 'Timeout' };
    }
    return { status: 502, ok: false, rawText: null };
  }
}
