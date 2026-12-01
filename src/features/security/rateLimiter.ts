/**
 * Client-side throttle and request budget for every call to the backend (founder's request, 03/12/2026).
 * The server enforces the real limits (429); this keeps a bug or a stuck button from flooding it, and gives a
 * clear message before the server has to refuse.
 */

export type LimitRule = { max: number; windowMs: number };

export type RequestKind = 'auth' | 'read' | 'write' | 'function';

/** Per-kind limits on one device, plus a daily budget of requests (all kinds together). */
export const CLIENT_LIMITS: Record<RequestKind, LimitRule> & { daily: LimitRule } = {
  auth: { max: 12, windowMs: 60_000 },
  read: { max: 120, windowMs: 60_000 },
  write: { max: 60, windowMs: 60_000 },
  function: { max: 20, windowMs: 60_000 },
  daily: { max: 5_000, windowMs: 86_400_000 },
};

export class RateLimitError extends Error {
  readonly retryAfterMs: number;
  constructor(retryAfterMs: number) {
    super('Trop de requêtes. Réessayez dans un instant.');
    this.name = 'RateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

/** Sliding-window limiter (pure apart from the injected clock). */
export function createLimiter(rules: Record<string, LimitRule>, now: () => number = Date.now) {
  const hits = new Map<string, number[]>();
  const prune = (key: string, t: number) => {
    const rule = rules[key];
    const kept = (hits.get(key) ?? []).filter((h) => t - h < rule.windowMs);
    hits.set(key, kept);
    return kept;
  };
  return {
    /** Records one request for every key, or throws RateLimitError without recording anything. */
    take(keys: string[]) {
      const t = now();
      for (const key of keys) {
        const rule = rules[key];
        if (!rule) continue;
        const kept = prune(key, t);
        if (kept.length >= rule.max) throw new RateLimitError(rule.windowMs - (t - kept[0]));
      }
      for (const key of keys) if (rules[key]) hits.get(key)!.push(t);
    },
    reset() {
      hits.clear();
    },
  };
}

/** Which kind of backend request a URL and method are (Supabase Auth, Data API reads/writes, Edge Functions). */
export function requestKind(url: string, method = 'GET'): RequestKind {
  if (url.includes('/auth/v1/')) return 'auth';
  if (url.includes('/functions/v1/')) return 'function';
  const m = method.toUpperCase();
  return m === 'GET' || m === 'HEAD' ? 'read' : 'write';
}
