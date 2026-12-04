import type { Country, Currency, LevelId, SizeCategory } from '@/domain/types';

/**
 * Pricing configuration (PRD §3.6). Will move to the `pricing_config` table in phase 2.
 * All amounts are integer cents.
 */
export const CURRENCY_BY_COUNTRY: Record<Country, Currency> = { FR: 'EUR', CH: 'CHF' };

/** Minimum daily price per pet, for boarding and home visits. CH = round10(round10(FR × 4000/1350) × 0.8) — values validated by the founder. */
export const MIN_DAILY_PRICE: Record<Country, Record<SizeCategory, number>> = {
  FR: { cat: 850, dogSmall: 900, dogMedium: 1100, dogLarge: 1300, dogXL: 1700 },
  CH: { cat: 2020, dogSmall: 2140, dogMedium: 2610, dogLarge: 3080, dogXL: 4030 },
};

/** Dog walking travel fee, per km, applied to the owner ↔ sitter round trip. */
export const KM_RATE: Record<Country, number> = { FR: 37, CH: 45 };

/** Fixed platform fee paid by the owner on top of the service price. */
export const OWNER_FEE_RATE = 0.05;

/** Commission deducted from the sitter payout, by level. */
export const SITTER_COMMISSION_RATE: Record<LevelId, number> = {
  beginner: 0.05,
  explorer: 0.04,
  advanced: 0.03,
  expert: 0.02,
  master: 0.01,
};

/**
 * Owner Club (founder's decision of 03/12/2026, replaces the −10 % of the PRD): the service fee drops from 5 % to
 * 1 % for members (`pricing_config.club_owner_fee_rate` on the server; 2 % until 04/12/2026, lowered by the founder
 * to make the Club worth it). With a Pro Pet Sitter at 0 %, 1 % does not quite pay the card processing: the yearly
 * subscription covers that difference.
 */
export const OWNER_CLUB_FEE_RATE = 0.01;
export const OWNER_CLUB_YEARLY_PRICE: Record<Country, number> = { FR: 4990, CH: 4990 };

export const NEGOTIATION = {
  /** Max offers each party can make in one thread (the owner's initial request counts as one). */
  maxOffersPerParty: 3,
  offerTtlHours: 48,
} as const;

/** Weight thresholds (kg) → size category. Upper bounds are exclusive. */
export const DOG_SIZE_THRESHOLDS_KG = { small: 10, medium: 25, large: 40 } as const;
