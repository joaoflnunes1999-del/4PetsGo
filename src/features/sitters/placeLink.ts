/**
 * The place of a search link from the site (founder's request of 30/12/2026: the site asks for the address). The
 * address never goes into the link: only a position rounded to 0.01° (about 1 km) and the place's name (« 75007
 * Paris »), so neither the browser history nor a server log keeps it. Used by the site's search (compiled into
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

export type SearchLink = { service?: string; near?: NearPoint; place?: string; cp?: string };

/** The query of a search link: the place (near + place) when there is one, otherwise the postal code. */
export function searchQuery(link: SearchLink): string {
  const parts: string[] = [];
  if (link.service) parts.push(`service=${encodeURIComponent(link.service)}`);
  if (link.near) {
    parts.push(`near=${nearValue(link.near)}`);
    const place = placeParam(link.place);
    if (place) parts.push(`place=${encodeURIComponent(place)}`);
  } else if (link.cp) parts.push(`cp=${encodeURIComponent(link.cp)}`);
  return parts.join('&');
}
