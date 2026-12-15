import {
  GoogleGenerativeAI,
  type GenerateContentRequest,
  type GenerateContentResult,
  type GenerativeModel,
  type Part,
} from '@google/generative-ai';

export function getGeminiClient(): GoogleGenerativeAI | null {
  const apiKey = process.env.GEMINI_API_KEY || '';
  if (!apiKey) return null;
  return new GoogleGenerativeAI(apiKey);
}

/**
 * Default model ordering tuned for low latency, high tool-calling accuracy,
 * and resilience against Google AI demand spikes.
 */
export const GEMINI_FALLBACK_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
] as const;

export const GEMINI_MODEL = process.env.GEMINI_MODEL || GEMINI_FALLBACK_MODELS[0];

/**
 * Lightweight per-instance circuit breaker so warm serverless functions
 * immediately skip a Gemini model that recently timed out or returned 503/429.
 */
const MODEL_COOLDOWN_MS = 90_000;
const degradedUntil = new Map<string, number>();

export function isTransientGeminiError(err: unknown): boolean {
  const msg = String((err as { message?: string } | null)?.message || err || '').toLowerCase();
  const name = String((err as { name?: string } | null)?.name || '').toLowerCase();
  return (
    name === 'aborterror' ||
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('504') ||
    msg.includes('high demand') ||
    msg.includes('unavailable') ||
    msg.includes('overloaded') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('aborted') ||
    msg.includes('fetch failed') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout')
  );
}

export function markGeminiModelDegraded(modelName: string, cooldownMs = MODEL_COOLDOWN_MS): void {
  degradedUntil.set(modelName, Date.now() + cooldownMs);
}

export function markGeminiModelHealthy(modelName: string): void {
  degradedUntil.delete(modelName);
}

export function resetGeminiModelHealth(): void {
  degradedUntil.clear();
}

/**
 * Returns candidate models with healthy models first and recently degraded models
 * moved to the tail (so degraded models are still tried as a last resort if needed).
 */
export function getOrderedGeminiModels(
  candidates: readonly string[] = GEMINI_FALLBACK_MODELS
): string[] {
  const now = Date.now();
  const unique: string[] = [];
  for (const m of candidates) {
    if (m && !unique.includes(m)) unique.push(m);
  }
  const healthy: string[] = [];
  const cooling: Array<{ model: string; until: number }> = [];

  for (const model of unique) {
    const until = degradedUntil.get(model);
    if (until && until > now) {
      cooling.push({ model, until });
    } else {
      if (until) degradedUntil.delete(model);
      healthy.push(model);
    }
  }

  cooling.sort((a, b) => a.until - b.until);
  return [...healthy, ...cooling.map((c) => c.model)];
}

/**
 * Wraps GenerativeModel.generateContent with a true AbortController timeout
 * so hung Google AI requests abort cleanly instead of burning serverless budget.
 */
export async function generateContentWithTimeout(
  model: GenerativeModel,
  request: GenerateContentRequest | string | Array<string | Part>,
  timeoutMs: number,
  modelLabel = 'gemini'
): Promise<GenerateContentResult> {
  const effectiveTimeout = Math.max(50, Math.floor(timeoutMs));
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;

  const timeoutError = () =>
    new Error(`Timeout: ${modelLabel} took over ${Math.max(1, Math.round(effectiveTimeout / 1000))}s`);

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      reject(timeoutError());
      controller.abort();
    }, effectiveTimeout);
  });

  const sdkPromise = model.generateContent(request, {
    signal: controller.signal,
    timeout: effectiveTimeout,
  });
  // Avoid unhandled rejection if timeoutPromise wins and controller.abort() rejects sdkPromise
  sdkPromise.catch(() => {});

  try {
    return await Promise.race([sdkPromise, timeoutPromise]);
  } catch (err) {
    if (timedOut) {
      throw timeoutError();
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
