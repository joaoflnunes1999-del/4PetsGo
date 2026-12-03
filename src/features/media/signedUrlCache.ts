/**
 * Signed URLs of private files (cost audit, 03/12/2026). They used to be created again on every refresh (every
 * minute), so the URL of each photo changed and the browser downloaded it again from Storage. Now a URL is kept and
 * reused until it is close to expiring: the same photo is downloaded once and then comes from the cache. Pure and
 * tested; the app keeps the entries in memory and on the device.
 */
export const SIGNED_URL_SECONDS = 24 * 60 * 60;
/** A URL is replaced when it has less than this left (never handed out about to expire). */
export const SIGNED_URL_MIN_LEFT_MS = 3 * 60 * 60 * 1000;

export type SignedEntry = { url: string; expiresAt: number };
export type SignedCache = Record<string, SignedEntry>;

const key = (bucket: string, path: string) => `${bucket}/${path}`;

/** Paths of a bucket that already have a usable URL, and those to sign. */
export function splitCached(cache: SignedCache, bucket: string, paths: string[], now: number) {
  const hits: Record<string, string> = {};
  const missing: string[] = [];
  for (const p of new Set(paths)) {
    const e = cache[key(bucket, p)];
    if (e && e.expiresAt - now >= SIGNED_URL_MIN_LEFT_MS) hits[p] = e.url;
    else missing.push(p);
  }
  return { hits, missing };
}

/** The cache with the new URLs, without the expired ones (bounded in size). */
export function withSigned(cache: SignedCache, bucket: string, urls: Record<string, string>, now: number, max = 2000): SignedCache {
  const next: SignedCache = {};
  for (const [k, e] of Object.entries(cache)) if (e.expiresAt > now) next[k] = e;
  for (const [p, url] of Object.entries(urls)) next[key(bucket, p)] = { url, expiresAt: now + SIGNED_URL_SECONDS * 1000 };
  const entries = Object.entries(next);
  return entries.length <= max ? next : Object.fromEntries(entries.sort((a, b) => b[1].expiresAt - a[1].expiresAt).slice(0, max));
}
