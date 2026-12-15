import { describe, it, expect, beforeEach } from 'vitest';
import {
  GEMINI_FALLBACK_MODELS,
  getOrderedGeminiModels,
  markGeminiModelDegraded,
  markGeminiModelHealthy,
  resetGeminiModelHealth,
  isTransientGeminiError,
  generateContentWithTimeout,
} from '@/lib/gemini';

describe('Gemini resilient routing & circuit breaker', () => {
  beforeEach(() => {
    resetGeminiModelHealth();
  });

  it('orders fast healthy models ahead of slower/heavier defaults', () => {
    const ordered = getOrderedGeminiModels();
    expect(ordered).toEqual([...GEMINI_FALLBACK_MODELS]);
    expect(ordered[0]).toBe('gemini-3-flash-preview');
    expect(ordered[1]).toBe('gemini-3.5-flash-lite');
  });

  it('moves degraded models to the tail and restores them once healthy', () => {
    markGeminiModelDegraded('gemini-3-flash-preview', 60_000);
    const afterDegrade = getOrderedGeminiModels();
    expect(afterDegrade[0]).toBe('gemini-3.5-flash-lite');
    expect(afterDegrade[afterDegrade.length - 1]).toBe('gemini-3-flash-preview');

    markGeminiModelHealthy('gemini-3-flash-preview');
    expect(getOrderedGeminiModels()[0]).toBe('gemini-3-flash-preview');
  });

  it('correctly classifies transient vs permanent Gemini errors', () => {
    expect(isTransientGeminiError(new Error('[503 Service Unavailable] high demand'))).toBe(true);
    expect(isTransientGeminiError(new Error('429 Too Many Requests'))).toBe(true);
    expect(isTransientGeminiError(new Error('Timeout: gemini-3.5-flash took over 14s'))).toBe(true);
    expect(isTransientGeminiError(new Error('fetch failed'))).toBe(true);
    expect(isTransientGeminiError(new Error('400 Invalid JSON schema'))).toBe(false);
  });

  it('aborts hung generateContent calls cleanly via AbortSignal', async () => {
    let signalAborted = false;
    const fakeModel = {
      generateContent: (_req: unknown, opts?: { signal?: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          opts?.signal?.addEventListener('abort', () => {
            signalAborted = true;
            reject(new Error('Aborted'));
          });
        }),
    } as any;

    await expect(
      generateContentWithTimeout(fakeModel, 'hello', 80, 'test-model')
    ).rejects.toThrow(/Timeout: test-model/i);
    expect(signalAborted).toBe(true);
  });
});
