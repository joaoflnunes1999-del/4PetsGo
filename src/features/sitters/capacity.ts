/**
 * Agenda Pro (founder's decision of 03/12/2026): can a Pet Sitter take a job on some days? Same rules as the
 * server (`private.sitter_take_check`): holidays always; a free Pet Sitter's day is taken by any mission; a Pro
 * takes several visits and walks a day up to their capacity, a stay still needs empty days (one stay at a time),
 * plus weekly days off, a pause between stays and a minimum notice for new requests.
 */
import type { AgendaRules, BookingRequest, DayLoad, ServiceType, SitterProfile } from '@/domain/types';
import { addDays } from '@/features/calendar/calendar';
import { toIsoDay } from '@/lib/dates';
import { isProActive } from '@/features/pro/pro';

export const DEFAULT_AGENDA_RULES: AgendaRules = { maxVisitsPerDay: 1, maxWalksPerDay: 1, weeklyOffDays: [], boardingGapDays: 0, minNoticeDays: 0 };
export const AGENDA_LIMITS = { maxVisitsPerDay: 8, maxWalksPerDay: 10, boardingGapDays: 3, minNoticeDays: 14 } as const;

/** A request seen from the sitter's agenda: the service, and how many walks (1 otherwise). */
export type Job = { service: ServiceType; units?: number };

type Sitter = Pick<SitterProfile, 'unavailableDates' | 'bookedDates' | 'dayLoads' | 'agendaRules' | 'proUntil'>;

/** ISO weekday of a day: 1 = Monday … 7 = Sunday. */
export const isoWeekday = (iso: string): number => ((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** The rules in force: the sitter's settings while Pro, the free rules otherwise. */
export function rulesInForce(s: Sitter, now = Date.now()): AgendaRules & { pro: boolean } {
  const pro = isProActive(s.proUntil, now);
  return pro ? { ...DEFAULT_AGENDA_RULES, ...s.agendaRules, pro } : { ...DEFAULT_AGENDA_RULES, pro };
}

/** Loads of each day; without the server's loads, mission days count as stays (demo, older data). */
function loadsOf(s: Sitter): Record<string, DayLoad> {
  if (s.dayLoads) return s.dayLoads;
  return Object.fromEntries((s.bookedDates ?? []).map((d) => [d, { boarding: true, visits: 0, walks: 0 }]));
}

const busy = (l: DayLoad | undefined) => !!l && (l.boarding || l.visits > 0 || l.walks > 0);

/** Is this day's capacity already used for the job? */
function full(l: DayLoad | undefined, job: Job, r: AgendaRules & { pro: boolean }): boolean {
  if (!busy(l)) return false;
  if (!r.pro || job.service === 'boarding' || l!.boarding) return true;
  const units = job.service === 'dogWalking' ? Math.max(1, job.units ?? 1) : 1;
  return job.service === 'homeVisits' ? l!.visits + units > r.maxVisitsPerDay : l!.walks + units > r.maxWalksPerDay;
}

/** Can the sitter take this job on these days (a new request, `today` for the notice)? */
export function canTake(s: Sitter, dates: string[], job: Job, today: string, now = Date.now()): boolean {
  if (!dates.length) return true;
  const r = rulesInForce(s, now);
  const loads = loadsOf(s);
  const sorted = [...dates].sort();
  if (r.pro && sorted[0] < addDays(today, r.minNoticeDays)) return false;
  for (const d of sorted) {
    if (s.unavailableDates.includes(d)) return false;
    if (r.pro && r.weeklyOffDays.includes(isoWeekday(d))) return false;
    if (full(loads[d], job, r)) return false;
  }
  if (r.pro && job.service === 'boarding' && r.boardingGapDays > 0) {
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    for (let i = 1; i <= r.boardingGapDays; i++) {
      if (loads[addDays(first, -i)]?.boarding || loads[addDays(last, i)]?.boarding) return false;
    }
  }
  return true;
}

/** Days a calendar must refuse for this job (holidays, full days, Pro rules), over the next `horizon` days. */
export function blockedDays(s: Sitter, job: Job, today: string, horizon = 400, now = Date.now()): Set<string> {
  const out = new Set(s.unavailableDates);
  const r = rulesInForce(s, now);
  const loads = loadsOf(s);
  Object.entries(loads).forEach(([d, l]) => full(l, job, r) && out.add(d));
  if (r.pro) {
    for (let i = 0; i < horizon; i++) {
      const d = addDays(today, i);
      if (i < r.minNoticeDays || r.weeklyOffDays.includes(isoWeekday(d))) out.add(d);
    }
    if (job.service === 'boarding' && r.boardingGapDays > 0) {
      Object.entries(loads)
        .filter(([, l]) => l.boarding)
        .forEach(([d]) => {
          for (let i = 1; i <= r.boardingGapDays; i++) out.add(addDays(d, -i)).add(addDays(d, i));
        });
    }
  }
  return out;
}

/** Loads of the locked requests of this device that the server does not report (demo, local requests). */
export function loadsFromRequests(
  requests: (Pick<BookingRequest, 'status' | 'lockedSitterId' | 'startDate' | 'days' | 'service' | 'remote' | 'missionEndedAt'> & { trialDate?: string })[],
): Record<string, Record<string, DayLoad>> {
  const out: Record<string, Record<string, DayLoad>> = {};
  requests
    .filter((r) => r.status === 'locked' && r.lockedSitterId && !r.remote)
    .forEach((r) => {
      const n = r.service === 'dogWalking' ? 1 : r.days;
      // A mission ended early frees the days after its end.
      const end = r.missionEndedAt ? toIsoDay(new Date(r.missionEndedAt)) : undefined;
      for (let i = 0; i < n; i++) {
        const d = addDays(r.startDate, i);
        if (end && d > end) break;
        const l = ((out[r.lockedSitterId!] ??= {})[d] ??= { boarding: false, visits: 0, walks: 0 });
        if (r.service === 'boarding') l.boarding = true;
        else if (r.service === 'homeVisits') l.visits += 1;
        else l.walks += r.days;
      }
      // The trial night (« Nuit d'essai ») takes the night too.
      if (r.trialDate) ((out[r.lockedSitterId!] ??= {})[r.trialDate] ??= { boarding: false, visits: 0, walks: 0 }).boarding = true;
    });
  return out;
}

/** Adds two sets of loads (server + this device). */
export function mergeLoads(
  a: Record<string, Record<string, DayLoad>>,
  b: Record<string, Record<string, DayLoad>>,
): Record<string, Record<string, DayLoad>> {
  const out: Record<string, Record<string, DayLoad>> = {};
  for (const src of [a, b])
    Object.entries(src).forEach(([id, days]) =>
      Object.entries(days).forEach(([d, l]) => {
        const t = ((out[id] ??= {})[d] ??= { boarding: false, visits: 0, walks: 0 });
        t.boarding ||= l.boarding;
        t.visits += l.visits;
        t.walks += l.walks;
      }),
    );
  return out;
}

/** Days holding anything (the mission days of an agenda). */
export const loadedDays = (loads: Record<string, DayLoad> = {}): string[] => Object.keys(loads).filter((d) => busy(loads[d])).sort();

