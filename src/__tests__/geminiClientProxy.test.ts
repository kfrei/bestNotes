import { describe, expect, it } from 'vitest';
import {
  GEMINI_CLOUD_PROXY_SENTINEL,
  partitionClientGeminiKeys,
  sanitizeGeminiProxyModelName,
} from '../services/ai/geminiClientProxy';

describe('Gemini Cloud Proxy Security & Key Partitioning', () => {
  it('accepts valid Gemini model IDs and rejects path-traversal or malformed names', () => {
    expect(sanitizeGeminiProxyModelName('gemini-4-hydrogen')).toBe('gemini-4-hydrogen');
    expect(sanitizeGeminiProxyModelName('models/gemini-3.8-flash')).toBe('gemini-3.8-flash');
    expect(sanitizeGeminiProxyModelName('gemini-3.5-flash-lite')).toBe('gemini-3.5-flash-lite');

    expect(sanitizeGeminiProxyModelName('../admin:delete')).toBeNull();
    expect(sanitizeGeminiProxyModelName('gpt-4o')).toBeNull();
    expect(sanitizeGeminiProxyModelName('')).toBeNull();
  });

  it('partitions personal BYOK keys from the `__CLOUD_PROXY__` sentinel cleanly', () => {
    expect(partitionClientGeminiKeys('')).toEqual({
      directKeys: [],
      shouldFallbackToProxy: true,
    });

    expect(partitionClientGeminiKeys(GEMINI_CLOUD_PROXY_SENTINEL)).toEqual({
      directKeys: [],
      shouldFallbackToProxy: true,
    });

    expect(partitionClientGeminiKeys(['AIzaPersonalKey1234567890', GEMINI_CLOUD_PROXY_SENTINEL])).toEqual({
      directKeys: ['AIzaPersonalKey1234567890'],
      shouldFallbackToProxy: true,
    });

    expect(partitionClientGeminiKeys(['AIzaPersonalKey1234567890'])).toEqual({
      directKeys: ['AIzaPersonalKey1234567890'],
      shouldFallbackToProxy: false,
    });
  });
});
