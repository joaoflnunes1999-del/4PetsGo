/**
 * Calendar logic shared by the booking date picker (Owner) and the Pet Sitter's agenda (pure, tested).
 * Days are ISO dates "yyyy-mm-dd"; weeks start on Monday (France, Switzerland).
 */
export type DayIso = string;
export type Range = { start: DayIso; end?: DayIso };

const parse = (iso: DayIso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const fmt = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const DAY = 86400_000;

export const addDays = (iso: DayIso, n: number): DayIso => fmt(parse(iso) + n * DAY);
/** Number of days from `a` to `b` (b − a). */
export const diffDays = (a: DayIso, b: DayIso) => Math.round((parse(b) - parse(a)) / DAY);

/** Every day of the range, both ends included. */
export function daysOf(start: DayIso, end: DayIso = start): DayIso[] {
  const n = Math.max(0, diffDays(start, end));
  return Array.from({ length: n + 1 }, (_, i) => addDays(start, i));
}

/** Month grid: rows of 7 days (Monday first), `null` outside the month. `month` is 1–12. */
export function monthGrid(year: number, month: number): (DayIso | null)[][] {
  const first = Date.UTC(year, month - 1, 1);
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (new Date(first).getUTCDay() + 6) % 7; // Monday = 0
  const cells: (DayIso | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => fmt(first + i * DAY))];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
}

/** The month after (or before, with −1) `year`/`month`. */
export function shiftMonth(year: number, month: number, by: number): { year: number; month: number } {
  const i = year * 12 + (month - 1) + by;
  return { year: Math.floor(i / 12), month: (i % 12) + 1 };
}

export type DayState = { disabled: boolean; blocked: boolean; inRange: boolean; isStart: boolean; isEnd: boolean };

/** How a day looks in the picker: before `min` or after `max` it is disabled; a blocked day cannot be booked. */
export function dayState(day: DayIso, range: Range | undefined, opts: { min?: DayIso; max?: DayIso; blocked?: ReadonlySet<DayIso> }): DayState {
  const blocked = !!opts.blocked?.has(day);
  const disabled = (!!opts.min && day < opts.min) || (!!opts.max && day > opts.max) || blocked;
  const end = range?.end ?? range?.start;
  const inRange = !!range && day >= range.start && !!end && day <= end;
  return { disabled, blocked, inRange, isStart: range?.start === day, isEnd: end === day };
}

/**
 * Airbnb-like selection: the first tap picks the start; the second tap, on a later day with no blocked day in
 * between, picks the end; anything else starts again from the tapped day. `single` keeps one day (walks).
 */
export function selectDay(range: Range | undefined, day: DayIso, opts: { blocked?: ReadonlySet<DayIso>; single?: boolean; maxDays?: number } = {}): Range {
  if (opts.single || !range || range.end || day < range.start) return { start: day };
  if (day === range.start) return { start: day, end: day };
  const span = daysOf(range.start, day);
  if (span.some((d) => opts.blocked?.has(d))) return { start: day };
  if (opts.maxDays && span.length > opts.maxDays) return { start: day };
  return { start: range.start, end: day };
}

/** Start and number of days of a (possibly open) range. */
export const rangeLength = (r: Range) => diffDays(r.start, r.end ?? r.start) + 1;

/** Pet Sitter agenda: tapping a free day adds it to the holidays, tapping a holiday frees it (never a mission day). */
export function toggleHoliday(holidays: DayIso[], day: DayIso, missionDays: ReadonlySet<DayIso>): DayIso[] {
  if (missionDays.has(day)) return holidays;
  return holidays.includes(day) ? holidays.filter((d) => d !== day) : [...holidays, day].sort();
}

/** Adds a whole period to the holidays (mission days inside it are left as they are). */
export function addHolidayRange(holidays: DayIso[], range: Range, missionDays: ReadonlySet<DayIso>): DayIso[] {
  const set = new Set(holidays);
  daysOf(range.start, range.end ?? range.start).forEach((d) => !missionDays.has(d) && set.add(d));
  return [...set].sort();
}
