/**
 * The place of a search link from the site (founder's request of 30/12/2026: the site asks for the address). The
 * address never goes into the link: only a position rounded to 0.01° (about 1 km) and the place's name (« 75007
 * Paris »), so neither the browser history nor a server log keeps it. The dates of the stay go as `start` and `end`
 * (first and last day, ISO). Used by the site's search (compiled into
 * site/address.js by scripts/build-site.mjs), the visitors' page and the member's search. Pure and tested.
 */

export type NearPoint = { lat: number; lng: number };

const round = (x: number) => Math.round(x * 100) / 100;

/** A position rounded to about 1 km. */
export function roundNear(p: NearPoint): NearPoint {
  return { lat: round(p.lat), lng: round(p.lng) };
}

/** The `near` value of a link: « 48.86,2.31 ». */
export function nearValue(p: NearPoint): string {
  const r = roundNear(p);
  return `${r.lat.toFixed(2)},${r.lng.toFixed(2)}`;
}

/** The `near` of a link, rounded again, or nothing for a value that is not a position. */
export function nearParam(raw: unknown): NearPoint | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (typeof v !== 'string') return undefined;
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(v);
  if (!m) return undefined;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return undefined;
  return roundNear({ lat, lng });
}

export const PLACE_MAX = 60;

/** The `place` of a link: plain text, no tags or control characters, at most 60 characters. */
export function placeParam(raw: unknown): string {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (typeof v !== 'string') return '';
  return v
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, PLACE_MAX);
}

/** The name of a chosen address, never its street: « 75007 Paris », else the town, else the postal code. */
export function placeName(a: { postalCode?: string; city?: string }): string {
  return placeParam([a.postalCode, a.city].filter(Boolean).join(' '));
}

/** Dates of a link: the app's calendar limits (from today, at most a year ahead, 1 to 30 days). */
export const LINK_MAX_DAYS = 30;
export const LINK_AHEAD_DAYS = 365;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const dayMs = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  return new Date(ms).toISOString().slice(0, 10) === iso ? ms : NaN;
};

/** The first day and number of days of a link's `start` and `end`, or nothing when they are not a valid stay. */
export function datesParam(rawStart: unknown, rawEnd: unknown, today: string): { startDate: string; days: number } | undefined {
  const start = Array.isArray(rawStart) ? rawStart[0] : rawStart;
  const end = Array.isArray(rawEnd) ? rawEnd[0] : rawEnd;
  if (typeof start !== 'string' || typeof end !== 'string' || !ISO_DAY.test(start) || !ISO_DAY.test(end)) return undefined;
  const a = dayMs(start);
  const b = dayMs(end);
  const t = dayMs(today);
  if (Number.isNaN(a) || Number.isNaN(b) || Number.isNaN(t)) return undefined;
  const days = Math.round((b - a) / 86400_000) + 1;
  const ahead = Math.round((a - t) / 86400_000);
  if (ahead < 0 || ahead > LINK_AHEAD_DAYS || days < 1 || days > LINK_MAX_DAYS) return undefined;
  return { startDate: start, days };
}

/** The `start` and `end` of a link for a first day and a number of days (none without dates). */
export function linkDates(dates: { startDate: string; days: number } | undefined): { start?: string; end?: string } {
  if (!dates) return {};
  const a = dayMs(dates.startDate);
  if (Number.isNaN(a) || dates.days < 1) return {};
  return { start: dates.startDate, end: new Date(a + (dates.days - 1) * 86400_000).toISOString().slice(0, 10) };
}

export type SearchLink = { service?: string; near?: NearPoint; place?: string; cp?: string; start?: string; end?: string };

/** The query of a search link: the place (near + place) when there is one, otherwise the postal code; then the dates. */
export function searchQuery(link: SearchLink): string {
  const parts: string[] = [];
  if (link.service) parts.push(`service=${encodeURIComponent(link.service)}`);
  if (link.near) {
    parts.push(`near=${nearValue(link.near)}`);
    const place = placeParam(link.place);
    if (place) parts.push(`place=${encodeURIComponent(place)}`);
  } else if (link.cp) parts.push(`cp=${encodeURIComponent(link.cp)}`);
  if (link.start && link.end && ISO_DAY.test(link.start) && ISO_DAY.test(link.end) && link.end >= link.start) {
    parts.push(`start=${link.start}`, `end=${link.end}`);
  }
  return parts.join('&');
}
