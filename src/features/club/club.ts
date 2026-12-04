/**
 * Owner Club (founder's decisions of 03/12/2026): a yearly subscription for Owners, 49,90 € or CHF 49.90, the
 * Owners' half of what 4PetsGo Pro is for Pet Sitters. It gives:
 *  - 4PetsGo's service fee at 1 % instead of 5 % (founder's decision of 04/12/2026, 2 % before): five times less;
 *    with a Pro Pet Sitter at 0 % commission, a mission's card processing can cost a little more than 1 %, which the
 *    yearly subscription pays for;
 *  - that fee refunded too when the member cancels;
 *  - priority: their requests come first in the Pet Sitter's list, with the crown;
 *  - availability alerts: a favourite Pet Sitter frees days, a new Pro Pet Sitter opens near home;
 *  - the crown on their profile and priority support.
 * The server decides who is a member (`profiles.club_until`, written by the Stripe webhook only).
 */
import type { SitterProfile } from '@/domain/types';
import { OWNER_CLUB_FEE_RATE, OWNER_FEE_RATE } from '@/features/pricing/config';
import { isProActive } from '@/features/pro/pro';
import { distanceKm } from '@/features/sitters/geo';

export const CLUB_PRICE_CENTS = 4990;

/** Member while `clubUntil` is in the future (or, without a server, the demo switch). */
export function isClubActive(owner: { clubUntil?: string; ownerClub?: boolean } | undefined | null, now = Date.now()): boolean {
  if (!owner) return false;
  if (owner.clubUntil) {
    const t = Date.parse(owner.clubUntil);
    return Number.isFinite(t) && t > now;
  }
  return !!owner.ownerClub;
}

export const ownerFeeRate = (member: boolean) => (member ? OWNER_CLUB_FEE_RATE : OWNER_FEE_RATE);

/** What the Club saves on a mission price (the 5 % fee minus the 1 % one, each rounded as the server does). */
export const clubSavingCents = (priceCents: number) =>
  Math.round(priceCents * OWNER_FEE_RATE) - Math.round(priceCents * OWNER_CLUB_FEE_RATE);

/** Total saved on a list of mission prices. */
export const clubSavingsTotal = (prices: number[]) => prices.reduce((sum, p) => sum + clubSavingCents(p), 0);

/** Yearly bookings above which the Club costs 4PetsGo more than it brings (net price ÷ saved rate). */
export const clubBreakEvenCents = (netPriceCents: number) => Math.round(netPriceCents / (OWNER_FEE_RATE - OWNER_CLUB_FEE_RATE));

// ---------------------------------------------------------------------------------------------------------------
// Availability alerts (members only), computed on the device from what the app already reads.
// ---------------------------------------------------------------------------------------------------------------
export type ClubAlert = {
  id: string;
  kind: 'freed' | 'newSitter';
  sitterId: string;
  sitterName: string;
  /** First freed day (« freed »). */
  day?: string;
  at: string;
};

export type ClubWatch = {
  /** Busy days (holidays and stays) of each favourite, from today on. */
  busy: Record<string, string[]>;
  /** Pet Sitters already seen near home. */
  known: string[];
  alerts: ClubAlert[];
  /** Alerts read up to this time. */
  seenAt?: string;
};

type WatchedSitter = Pick<SitterProfile, 'id' | 'handle' | 'firstName' | 'location' | 'unavailableDates' | 'bookedDates' | 'dayLoads' | 'proUntil'>;

/** Holidays and stays of a Pet Sitter from `today` on (sorted). */
export function busyDays(s: WatchedSitter, today: string): string[] {
  const out = new Set<string>();
  s.unavailableDates.forEach((d) => out.add(d));
  (s.bookedDates ?? []).forEach((d) => out.add(d));
  Object.entries(s.dayLoads ?? {}).forEach(([d, l]) => l.boarding && out.add(d));
  return [...out].filter((d) => d >= today).sort();
}

export const NEARBY_KM = 15;
const MAX_ALERTS = 50;

/**
 * Next state of the watch. The first look only takes a snapshot (no alert); afterwards a favourite whose busy
 * day became free gives « freed » (first freed day), and a Pro Pet Sitter never seen before within 15 km of home
 * gives « newSitter ». Alerts are newest first, never repeated, 50 at most.
 */
export function nextClubWatch(
  prev: ClubWatch | undefined,
  input: { sitters: WatchedSitter[]; favorites: string[]; home?: { lat: number; lng: number }; today: string; now: string },
): ClubWatch {
  const { sitters, favorites, home, today, now } = input;
  const near = (s: WatchedSitter) => !!home && distanceKm(home, s.location) <= NEARBY_KM;
  const busy: Record<string, string[]> = {};
  sitters.filter((s) => favorites.includes(s.id)).forEach((s) => (busy[s.id] = busyDays(s, today)));
  const nearIds = sitters.filter(near).map((s) => s.id);
  if (!prev) return { busy, known: nearIds, alerts: [] };

  const fresh: ClubAlert[] = [];
  const name = (s: WatchedSitter) => s.handle || s.firstName;
  sitters.forEach((s) => {
    const before = prev.busy[s.id];
    if (before && busy[s.id]) {
      const now = new Set(busy[s.id]);
      const freed = before.filter((d) => d >= today && !now.has(d));
      if (freed.length) fresh.push({ id: `freed:${s.id}:${freed[0]}`, kind: 'freed', sitterId: s.id, sitterName: name(s), day: freed[0], at: input.now });
    }
    if (near(s) && !prev.known.includes(s.id) && isProActive(s.proUntil, Date.parse(now))) {
      fresh.push({ id: `new:${s.id}`, kind: 'newSitter', sitterId: s.id, sitterName: name(s), at: input.now });
    }
  });
  const have = new Set(prev.alerts.map((a) => a.id));
  const alerts = [...fresh.filter((a) => !have.has(a.id)), ...prev.alerts].slice(0, MAX_ALERTS);
  return { busy, known: [...new Set([...prev.known, ...nearIds])], alerts, seenAt: prev.seenAt };
}

/** Alerts not read yet. */
export const unreadClubAlerts = (w: ClubWatch | undefined) => (w ? w.alerts.filter((a) => !w.seenAt || a.at > w.seenAt).length : 0);

/**
 * Pet Sitter's list (Owner Club priority): open requests of members first, the rest in its order.
 */
export function prioritizeClub<R extends { ownerClub?: boolean; status: string }>(requests: R[]): R[] {
  const first = requests.filter((r) => r.ownerClub && r.status === 'open');
  return [...first, ...requests.filter((r) => !first.includes(r))];
}

/**
 * Saving of one mission paid as a member: 4 % of the price (5 % fee − 1 %); a cancelled one got its fee back,
 * where a non-member would have lost the whole 5 %.
 */
export const missionSavingCents = (priceCents: number, cancelled: boolean) =>
  cancelled ? Math.round(priceCents * OWNER_FEE_RATE) : clubSavingCents(priceCents);
