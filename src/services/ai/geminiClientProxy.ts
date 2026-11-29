/**
 * Client-side wrapper & pure validators for the secure `geminiGenerateProxy` Cloud Function (`europe-west1`).
 * Allows authenticated plans (`FREE`, `PLUS`, `ULTRA`) to invoke Gemini models without exposing shared API keys
 * in browser network traffic, while keeping full BYOK (Bring Your Own Key) support when a personal key is provided.
 */

import { httpsCallable } from 'firebase/functions';

export const GEMINI_CLOUD_PROXY_SENTINEL = '__CLOUD_PROXY__';

const ALLOWED_GEMINI_MODEL_RE = /^gemini-[a-z0-9.-]{2,64}$/i;

export interface GeminiProxyRequestPayload {
  model: string;
  contents: unknown[];
  generationConfig?: Record<string, unknown>;
}

export interface GeminiProxyResponsePayload {
  status: number;
  ok: boolean;
  rawText: string | null;
  error?: string;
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

  try {
    const { auth, cloudFunctions } = await import('../../firebase');
    if (!auth.currentUser) {
      return { status: 401, ok: false, rawText: null };
    }
    const callable = httpsCallable<GeminiProxyRequestPayload, GeminiProxyResponsePayload>(
      cloudFunctions,
      'geminiGenerateProxy'
    );
    const res = await callable({
      model: cleanModel,
      contents: payload.contents,
      generationConfig: payload.generationConfig,
    });
    const data = res.data;
    if (data && typeof data.status === 'number') {
      return {
        status: data.status,
        ok: Boolean(data.ok),
        rawText: typeof data.rawText === 'string' ? data.rawText : null,
        error: data.error,
      };
    }
    return { status: 502, ok: false, rawText: null };
  } catch (err: any) {
    const code = String(err?.code || '');
    if (code.includes('unauthenticated')) {
      return { status: 401, ok: false, rawText: null };
    }
    if (code.includes('resource-exhausted')) {
      return { status: 429, ok: false, rawText: null };
    }
    return { status: 502, ok: false, rawText: null };
  }
}
