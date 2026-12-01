/**
 * Session expiry on the device's own clock (bug report of 01/12/2026: on a computer whose clock is ahead, every
 * session looked expired at once, so the app renewed it again and again and the Google sign-in never settled).
 * The server says when the session ends (`expires_at`, server time) and for how long (`expires_in`): the end is
 * recomputed from the device's clock, so a wrong clock no longer matters.
 */
export function withLocalExpiry<T extends { expires_in?: unknown; expires_at?: unknown }>(body: T, nowSec: number): T {
  if (!body || typeof body !== 'object' || typeof body.expires_in !== 'number' || body.expires_in <= 0) return body;
  return { ...body, expires_at: Math.round(nowSec) + body.expires_in };
}

/** Auth answers that carry a new session (sign-in, refresh, e-mail link). */
export const isSessionResponse = (url: string) => /\/auth\/v1\/(token|verify)(\?|$)/.test(url);
