import { CLUB_PRICE_CENTS } from '@/features/club/club';
import { yearlyPerMonthCents, yearlySavingPercent } from '@/features/pricing/plans';
import { PRO_PRICE_CENTS } from '@/features/pro/pro';

/**
 * The offer at the end of sign-up (founder's request of 31/12/2026, layout A « Immersif »): the Owner Club for an
 * Owner, 4PetsGo Plus for a Pet Sitter, with the real prices only (no invented crossed price, no countdown).
 */
export type OfferRole = 'owner' | 'sitter';
export type OfferPlan = 'yearly' | 'monthly';

/** Where « Continuer sans » (and the close button) leads: each role's home. */
export const offerHome = (role: OfferRole): '/pets' | '/feed' => (role === 'owner' ? '/pets' : '/feed');

/** The two plans and what the yearly one saves against twelve months of the monthly one. */
export function offerPrices(role: OfferRole) {
  const cents = role === 'owner' ? CLUB_PRICE_CENTS : PRO_PRICE_CENTS;
  return {
    yearly: cents.yearly,
    monthly: cents.monthly,
    yearlyPerMonth: yearlyPerMonthCents(cents.yearly),
    savingPercent: yearlySavingPercent(cents.yearly, cents.monthly),
  };
}
