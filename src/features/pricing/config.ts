import type { Country, Currency, LevelId, SizeCategory } from '@/domain/types';
import { COUNTRIES } from '@/features/locale/countries';

/**
 * Pricing configuration (PRD §3.6). Will move to the `pricing_config` table in phase 2.
 * All amounts are integer cents.
 */
const codes = Object.keys(COUNTRIES) as Country[];
const perCountry = <T,>(f: (c: Country) => T) => Object.fromEntries(codes.map((c) => [c, f(c)])) as Record<Country, T>;

/** Euro everywhere, except Switzerland and Liechtenstein (CHF). */
export const CURRENCY_BY_COUNTRY: Record<Country, Currency> = perCountry((c) => COUNTRIES[c].currency);

/**
 * Minimum daily price per pet, for boarding and home visits (`features/locale/countries.ts`: France's prices scaled
 * by each country's minimum wage; CH = round10(round10(FR × 4000/1350) × 0.8), validated by the founder).
 */
export const MIN_DAILY_PRICE: Record<Country, Record<SizeCategory, number>> = perCountry((c) => COUNTRIES[c].minDaily);

/** Dog walking travel fee, per km, applied to the owner ↔ sitter round trip: the same in every country (founder's
 *  decision of 04/12/2026), 0,37 € or CHF 0.45. */
export const KM_RATE: Record<Country, number> = perCountry((c) => (COUNTRIES[c].currency === 'CHF' ? 45 : 37));

/** Fixed platform fee paid by the owner on top of the service price: 10 % (founder's decision of 29/12/2026, 5 % before). */
export const OWNER_FEE_RATE = 0.1;

/** Commission deducted from the sitter payout, by level. */
export const SITTER_COMMISSION_RATE: Record<LevelId, number> = {
  beginner: 0.05,
  explorer: 0.04,
  advanced: 0.03,
  expert: 0.02,
  master: 0.01,
};

/**
 * Owner Club (founder's decision of 03/12/2026, replaces the −10 % of the PRD): the service fee is five times lower
 * for members, 2 % instead of 10 % (founder's decision of 29/12/2026; 1 % instead of 5 % from 04/12/2026, 2 % before)
 * (`pricing_config.club_owner_fee_rate` on the server). 2 % pays the card processing (1,5 % + 0,25 € on a standard
 * European card) from about 53 € with a Pro Pet Sitter at 0 %; 1 % did not.
 */
export const OWNER_CLUB_FEE_RATE = 0.02;
/** The same price everywhere (founder's decision of 04/12/2026: subscriptions do not change with the country). */
export const OWNER_CLUB_YEARLY_PRICE: Record<Country, number> = perCountry(() => 4990);

export const NEGOTIATION = {
  /** Max offers each party can make in one thread (the owner's initial request counts as one). */
  maxOffersPerParty: 3,
  offerTtlHours: 48,
} as const;

/** Weight thresholds (kg) → size category. Upper bounds are exclusive. */
export const DOG_SIZE_THRESHOLDS_KG = { small: 10, medium: 25, large: 40 } as const;
