/**
 * Doherty threshold (UX law 9, founder's plan of 02/12/2026): an answer within 400 ms feels instant.
 * So nothing announces a wait that ends sooner: a spinner or progress only appears once 400 ms have passed.
 */
export const DOHERTY_MS = 400;

/** Whether a wait that started at `startedAt` deserves a visible progress sign at `now`. */
export function showProgress(startedAt: number | undefined, now: number, threshold = DOHERTY_MS): boolean {
  return startedAt !== undefined && now - startedAt >= threshold;
}

/** Remote image addresses worth warming up, without duplicates and at most `max` (local assets need none). */
export function prefetchable(uris: (string | undefined | null)[], max = 12): string[] {
  const out: string[] = [];
  for (const u of uris) {
    if (!u || !/^https?:\/\//.test(u) || out.includes(u)) continue;
    out.push(u);
    if (out.length >= max) break;
  }
  return out;
}
