/**
 * 4PetsGo Pro for Pet Sitters (founder's decision of 03/12/2026): 9,90 a month or 79 a year (same figures in
 * EUR and CHF), the second month offered after the first monthly payment, 0 % commission at any level (1 % until 03/12/2026: a Master had no reason left to stay Pro), the full
 * statistics with the demand in their area, a Pro badge and a limited « En avant » place at the top of the search
 * list. Levels stay the earned reputation; Paw Points are never bought. The server decides who is Pro
 * (`sitter_profiles.pro_until`, written by the Stripe webhook only); these functions only read it.
 */
import type { SitterProfile } from '@/domain/types';

export type ProPlan = 'monthly' | 'yearly';

/** Commission of a Pro Pet Sitter (same as `pricing_config.pro_commission` on the server). */
export const PRO_COMMISSION_RATE = 0;

/** Prices in cents, the same figures in EUR and CHF. */
export const PRO_PRICE_CENTS: Record<ProPlan, number> = { monthly: 990, yearly: 7900 };

/** At most this many Pro Pet Sitters are put « En avant » at the top of a search list. */
export const FEATURED_MAX = 2;

/** Pro while `proUntil` is in the future. */
export function isProActive(proUntil: string | undefined | null, now = Date.now()): boolean {
  if (!proUntil) return false;
  const t = Date.parse(proUntil);
  return Number.isFinite(t) && t > now;
}

/** Saving of the yearly plan against twelve months, in whole percent (33). */
export function yearlySavingPercent(): number {
  return Math.floor((1 - PRO_PRICE_CENTS.yearly / (PRO_PRICE_CENTS.monthly * 12)) * 100);
}

/** Price of one month on the yearly plan, in cents (rounded down: 6,58). */
export const yearlyPerMonthCents = (): number => Math.floor(PRO_PRICE_CENTS.yearly / 12);

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * « En avant »: up to `max` Pro Pet Sitters of the results go to the top, in an order that changes every day so
 * that no Pro holds the first place for ever. The rest keeps its natural order (proximity, reviews, Paw Points).
 */
export function featureProSitters<T extends { sitter: Pick<SitterProfile, 'id' | 'proUntil'> }>(
  ranked: T[],
  day: string,
  now = Date.now(),
  max = FEATURED_MAX,
): { list: T[]; featured: Set<string> } {
  const picked = ranked
    .filter((r) => isProActive(r.sitter.proUntil, now))
    .sort((a, b) => hash(`${day}|${a.sitter.id}`) - hash(`${day}|${b.sitter.id}`))
    .slice(0, max);
  const featured = new Set(picked.map((r) => r.sitter.id));
  return { list: [...picked, ...ranked.filter((r) => !featured.has(r.sitter.id))], featured };
}
