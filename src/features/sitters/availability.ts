import type { BookingRequest, SitterProfile } from '@/domain/types';
import { daysOf, addDays } from '@/features/calendar/calendar';

/** Days of a request (a stay, or the walks' first day for dog walking). */
export const requestDays = (r: Pick<BookingRequest, 'startDate' | 'days' | 'service'>) =>
  daysOf(r.startDate, addDays(r.startDate, (r.service === 'dogWalking' ? 1 : r.days) - 1));

/**
 * Days taken by missions, per sitter: locked requests on this device (until requests live on the server, block 2)
 * merged with what the server reports for registered sitters (`server`, sitter id → days).
 */
export function bookedDaysBySitter(requests: Pick<BookingRequest, 'status' | 'lockedSitterId' | 'startDate' | 'days' | 'service'>[], server: Record<string, string[]> = {}): Record<string, string[]> {
  const out: Record<string, Set<string>> = {};
  const add = (id: string, days: string[]) => days.forEach((d) => (out[id] ??= new Set()).add(d));
  requests.filter((r) => r.status === 'locked' && r.lockedSitterId).forEach((r) => add(r.lockedSitterId!, requestDays(r)));
  Object.entries(server).forEach(([id, days]) => add(id, days));
  return Object.fromEntries(Object.entries(out).map(([id, s]) => [id, [...s].sort()]));
}

/** The sitters with their mission days filled in (what search, profile and booking calendar read). */
export const withBookings = (sitters: SitterProfile[], booked: Record<string, string[]>): SitterProfile[] =>
  sitters.map((s) => (booked[s.id]?.length ? { ...s, bookedDates: booked[s.id] } : s));
