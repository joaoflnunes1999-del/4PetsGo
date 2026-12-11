/**
 * Owner Club « Planifier mes vacances » (founder's request, 06/12/2026): before booking their holidays, a member
 * compares the agendas of the Pet Sitters around them (favourites first, then the nearest), sees how many are free
 * each day, which ones are free for a whole period (the « match ») and the best periods for a given length. Only
 * free / busy days are used (holidays, mission days, Agenda Pro rules: `blockedDays`), never why.
 */
import type { GeoPoint, ServiceType, SitterProfile, SizeCategory, Species } from '@/domain/types';
import { addDays } from '@/features/calendar/calendar';
import { blockedDays, type Job } from '@/features/sitters/capacity';
import { distanceKm } from '@/features/sitters/geo';

/** How many Pet Sitters the planner compares at most. */
export const PLANNER_MAX_SITTERS = 20;
/** How far ahead the planner looks (about 6 months). */
export const PLANNER_HORIZON_DAYS = 183;

export type PlannerCriteria = {
  service: ServiceType;
  species: Species[];
  sizes: SizeCategory[];
  origin?: GeoPoint;
  favorites: string[];
  /** Max distance for a stay at the Pet Sitter's (the sitter's own radius for visits and walks). */
  boardingRadiusKm?: number;
};

/**
 * The Pet Sitters the planner compares: those who offer the service and accept every chosen pet, favourites first,
 * then the nearest within reach; `limit` at most.
 */
export function plannerSitters(sitters: SitterProfile[], c: PlannerCriteria, limit = PLANNER_MAX_SITTERS): SitterProfile[] {
  const fits = (s: SitterProfile) =>
    s.services.some((x) => x.type === c.service) && c.species.every((sp) => s.acceptedSpecies.includes(sp)) && c.sizes.every((sz) => sz === 'cat' || s.acceptedSizes.includes(sz));
  const dist = (s: SitterProfile) => (c.origin ? distanceKm(c.origin, s.location) : 0);
  const reach = (s: SitterProfile) => (c.service === 'boarding' ? (c.boardingRadiusKm ?? 30) : s.radiusKm);
  const favs = sitters.filter((s) => c.favorites.includes(s.id) && fits(s));
  const near = sitters
    .filter((s) => !c.favorites.includes(s.id) && fits(s) && (!c.origin || dist(s) <= reach(s)))
    .sort((a, b) => dist(a) - dist(b));
  return [...favs.sort((a, b) => dist(a) - dist(b)), ...near].slice(0, limit);
}

/** The days each sitter cannot take for this job, computed once. */
export function blockedBySitter(sitters: SitterProfile[], job: Job, today: string, now = Date.now()): Map<string, Set<string>> {
  return new Map(sitters.map((s) => [s.id, blockedDays(s, job, today, PLANNER_HORIZON_DAYS + 31, now)]));
}

/** How many of the sitters are free each day from `from` for `days` days (past days count 0). */
export function freeCounts(blocked: Map<string, Set<string>>, from: string, days: number, today: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i);
    let n = 0;
    if (d >= today) blocked.forEach((set) => !set.has(d) && n++);
    out[d] = n;
  }
  return out;
}

/** The sitters free on every day of the period (the « match »), in the planner's order. */
export function matchSitters(blocked: Map<string, Set<string>>, days: string[], today: string): string[] {
  if (!days.length || days[0] < today) return [];
  return [...blocked.entries()].filter(([, set]) => days.every((d) => !set.has(d))).map(([id]) => id);
}

export type BestPeriod = { start: string; end: string; free: number };

/**
 * The best periods of `length` days between tomorrow and the horizon: the most sitters free for the whole period,
 * earliest first on a tie, never overlapping; `top` at most, and only periods with at least one sitter free.
 */
export function bestPeriods(blocked: Map<string, Set<string>>, length: number, today: string, top = 3, horizon = PLANNER_HORIZON_DAYS): BestPeriod[] {
  const n = Math.max(1, Math.round(length));
  const candidates: BestPeriod[] = [];
  for (let i = 1; i + n - 1 <= horizon; i++) {
    const start = addDays(today, i);
    const days = Array.from({ length: n }, (_, k) => addDays(start, k));
    const free = matchSitters(blocked, days, today).length;
    if (free > 0) candidates.push({ start, end: days[n - 1], free });
  }
  candidates.sort((a, b) => b.free - a.free || (a.start < b.start ? -1 : 1));
  const picked: BestPeriod[] = [];
  for (const p of candidates) {
    if (picked.length >= top) break;
    if (picked.every((q) => p.end < q.start || p.start > q.end)) picked.push(p);
  }
  return picked;
}

/** The colour step of a day: 0 (none or one free), 1, 2, 3 (many free), relative to how many are compared. */
export function freeLevel(free: number, compared: number): 0 | 1 | 2 | 3 {
  if (free <= 1 || compared <= 0) return 0;
  const share = free / compared;
  return share >= 0.66 ? 3 : share >= 0.4 ? 2 : 1;
}
