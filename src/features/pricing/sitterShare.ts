import { levelFor } from '@/features/levels/levels';
import { isProActive, PRO_COMMISSION_RATE } from '@/features/pro/pro';

import { SITTER_COMMISSION_RATE } from './config';

/**
 * What the Pet Sitter sees in a negotiation (founder's decision, 02/12/2026): every amount already has their
 * commission taken off. Only the Owner sees the price they pay and the 4PetsGo fees. Offers stay stored as the
 * price paid by the Owner; these functions convert for display and back for a Pet Sitter's counter-offer.
 * Same rounding as the server (`price - round(price * rate)`, mission_lifecycle_wallet).
 */
export function commissionRateFor(pawPoints: number, proUntil?: string | null, now = Date.now()): number {
  const byLevel = SITTER_COMMISSION_RATE[levelFor(pawPoints).id];
  // 4PetsGo Pro: 0 % at any level (server: private.sitter_commission_for).
  return isProActive(proUntil, now) ? Math.min(byLevel, PRO_COMMISSION_RATE) : byLevel;
}

/** The Pet Sitter's share of a price, in cents. */
export function sitterNetCents(priceCents: number, rate: number): number {
  return priceCents - Math.round(priceCents * rate);
}

/** The lowest price whose share is at least `netCents` (a Pet Sitter types what they want to receive). */
export function priceForNet(netCents: number, rate: number): number {
  if (netCents <= 0) return 0;
  let price = Math.ceil(netCents / (1 - rate));
  while (sitterNetCents(price, rate) < netCents) price += 1;
  while (price > 0 && sitterNetCents(price - 1, rate) >= netCents) price -= 1;
  return price;
}
