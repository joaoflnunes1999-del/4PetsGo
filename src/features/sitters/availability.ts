import type { BookingRequest, SitterProfile } from '@/domain/types';
import { daysOf, addDays } from '@/features/calendar/calendar';
import type { MissionChat } from '@/features/chat/types';
import { toIsoDay } from '@/lib/dates';

/** Days of a request (a stay, or the walks' first day for dog walking). */
export const requestDays = (r: Pick<BookingRequest, 'startDate' | 'days' | 'service'>) =>
  daysOf(r.startDate, addDays(r.startDate, (r.service === 'dogWalking' ? 1 : r.days) - 1));

type Taking = Pick<BookingRequest, 'startDate' | 'days' | 'service' | 'missionEndedAt'>;

/**
 * The days a locked request still takes: all of them, or only up to the day its mission ended (founder's request,
 * 09/12/2026: a stay 20–25 Dec ended on the 22nd frees the 23rd to the 25th; one settled on 11 Dec frees them all).
 */
export function takenDays(r: Taking): string[] {
  const all = requestDays(r);
  if (!r.missionEndedAt) return all;
  const end = toIsoDay(new Date(r.missionEndedAt));
  return all.filter((d) => d <= end);
}

/** This device's missions (demo, no Supabase project) ended in their chat: the request learns when. */
export function withMissionEnds<R extends Pick<BookingRequest, 'id' | 'missionEndedAt'>>(requests: R[], chats: Record<string, Pick<MissionChat, 'status' | 'endedAt'>>): R[] {
  return requests.map((r) => {
    const c = chats[r.id];
    return !r.missionEndedAt && c?.status === 'completed' && c.endedAt ? { ...r, missionEndedAt: c.endedAt } : r;
  });
}

/**
 * Days taken by missions, per sitter: locked requests on this device (until requests live on the server, block 2)
 * merged with what the server reports for registered sitters (`server`, sitter id → days).
 */
export function bookedDaysBySitter(requests: (Pick<BookingRequest, 'status' | 'lockedSitterId'> & Taking)[], server: Record<string, string[]> = {}): Record<string, string[]> {
  const out: Record<string, Set<string>> = {};
  const add = (id: string, days: string[]) => days.forEach((d) => (out[id] ??= new Set()).add(d));
  requests.filter((r) => r.status === 'locked' && r.lockedSitterId).forEach((r) => add(r.lockedSitterId!, takenDays(r)));
  Object.entries(server).forEach(([id, days]) => add(id, days));
  return Object.fromEntries(Object.entries(out).map(([id, s]) => [id, [...s].sort()]));
}

/** The sitters with their mission days filled in (what search, profile and booking calendar read). */
export const withBookings = (sitters: SitterProfile[], booked: Record<string, string[]>): SitterProfile[] =>
  sitters.map((s) => (booked[s.id]?.length ? { ...s, bookedDates: booked[s.id] } : s));

/** Upcoming holidays as periods of consecutive days (what an Owner reads: "En vacances du … au …"). */
export function holidayPeriods(days: readonly string[], today: string): { start: string; end: string }[] {
  const sorted = [...new Set(days)].filter((d) => d >= today).sort();
  const out: { start: string; end: string }[] = [];
  for (const d of sorted) {
    const last = out[out.length - 1];
    if (last && addDays(last.end, 1) === d) last.end = d;
    else out.push({ start: d, end: d });
  }
  return out;
}

/** The sitter's missions on a day of their agenda (locked requests addressed to them on this device). */
export function missionsOnDay<R extends Pick<BookingRequest, 'status' | 'lockedSitterId'> & Taking>(
  requests: R[],
  sitterId: string,
  day: string,
): R[] {
  return requests.filter((r) => r.status === 'locked' && r.lockedSitterId === sitterId && takenDays(r).includes(day));
}
