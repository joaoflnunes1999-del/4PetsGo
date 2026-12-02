/**
 * Address suggestions while the member types (founder's request, 02/12/2026: "5 Avenue Anatole France" must offer
 * "5 Avenue Anatole France 75007 Paris"). Two official, free directories made for search-as-you-type, no key:
 *  * France: the Géoplateforme (IGN, Base Adresse Nationale), data.geopf.fr/geocodage;
 *  * Switzerland and Liechtenstein: the federal search service, api3.geo.admin.ch (official building addresses).
 * The chosen suggestion gives the exact position and the country, hence the currency (France → €, Switzerland and
 * Liechtenstein → CHF). Overseas departments are left out, as for postal codes. Pure and tested.
 */
import type { Country, GeoPoint } from '@/domain/types';

export type AddressSuggestion = {
  id: string;
  /** Full line shown to the member, e.g. "5 Avenue Anatole France, 75007 Paris". */
  label: string;
  street?: string;
  postalCode?: string;
  city?: string;
  country: Country;
  point: GeoPoint;
};

export const MIN_QUERY = 4;
const PER_COUNTRY = 4;

/** The two searches for a query (none under 4 characters). */
export function searchUrls(query: string): { fr: string; ch: string } | undefined {
  const q = query.trim().replace(/\s+/g, ' ');
  if (q.length < MIN_QUERY) return undefined;
  const e = encodeURIComponent(q);
  return {
    fr: `https://data.geopf.fr/geocodage/search?q=${e}&autocomplete=1&limit=${PER_COUNTRY + 2}`,
    ch: `https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=${e}&type=locations&origins=address&limit=${PER_COUNTRY}&sr=4326`,
  };
}

type GeopfFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: { id?: string; label?: string; name?: string; street?: string; housenumber?: string; postcode?: string; city?: string; score?: number };
};

/** French directory (GeoJSON) → suggestions, best first; weak matches and overseas departments left out. */
export function fromGeopf(json: unknown): (AddressSuggestion & { score: number })[] {
  const features = ((json as { features?: GeopfFeature[] })?.features ?? []).filter(Boolean);
  const out: (AddressSuggestion & { score: number })[] = [];
  for (const f of features) {
    const p = f.properties ?? {};
    const c = f.geometry?.coordinates;
    if (!c || !p.label || !p.postcode || /^9[78]/.test(p.postcode)) continue;
    const score = p.score ?? 0;
    if (score < 0.45) continue;
    const street = p.name && p.name !== p.city ? p.name : undefined;
    out.push({
      id: `fr:${p.id ?? p.label}`,
      label: street ? `${street}, ${p.postcode} ${p.city ?? ''}`.trim() : `${p.postcode} ${p.city ?? ''}`.trim(),
      street,
      postalCode: p.postcode,
      city: p.city,
      country: 'FR',
      point: { lat: c[1], lng: c[0] },
      score,
    });
  }
  return out.sort((a, b) => b.score - a.score);
}

type GeoAdminResult = { id?: number; attrs?: { label?: string; lat?: number; lon?: number; featureId?: string } };

/** Swiss federal search → suggestions. Its label is "Rue de Lausanne 11 <b>1201 Genève</b>". */
export function fromGeoAdmin(json: unknown): AddressSuggestion[] {
  const results = ((json as { results?: GeoAdminResult[] })?.results ?? []).filter(Boolean);
  const out: AddressSuggestion[] = [];
  for (const r of results) {
    const a = r.attrs ?? {};
    if (!a.label || typeof a.lat !== 'number' || typeof a.lon !== 'number') continue;
    const text = a.label.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    const m = /^(.*?)\s*\b(\d{4})\s+(.+)$/.exec(text);
    const street = m?.[1]?.trim() || undefined;
    const postalCode = m?.[2];
    const city = m?.[3]?.trim();
    out.push({
      id: `ch:${a.featureId ?? r.id ?? text}`,
      label: street && postalCode ? `${street}, ${postalCode} ${city}` : text,
      street,
      postalCode,
      city,
      country: 'CH',
      point: { lat: a.lat, lng: a.lon },
    });
  }
  return out;
}

const words = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** Share of the typed words found in the suggestion (a word being typed matches the start of one). */
export function matchScore(query: string, label: string): number {
  const q = words(query);
  if (!q.length) return 0;
  const l = words(label);
  const hits = q.filter((w, i) => (/^\d+$/.test(w) ? l.includes(w) : i === q.length - 1 ? l.some((x) => x.startsWith(w)) : l.includes(w) || l.some((x) => w.length >= 3 && x.startsWith(w))));
  return hits.length / q.length;
}

/**
 * One list for the member, the best match first (share of the typed words it contains); on a tie, the country of
 * the postal code typed (5 digits: France, which then stays alone; 4 digits: Switzerland), else the device's.
 * No duplicates, 6 at most.
 */
export function mergeSuggestions(query: string, fr: AddressSuggestion[], ch: AddressSuggestion[], prefer: Country): AddressSuggestion[] {
  const hasFrCode = /\b\d{5}\b/.test(query);
  const hasChCode = !hasFrCode && /\b\d{4}\b/.test(query.replace(/^\s*\d{1,4}\s/, ''));
  const first: Country = hasFrCode ? 'FR' : hasChCode ? 'CH' : prefer;
  const all = [...fr.slice(0, PER_COUNTRY), ...(hasFrCode ? [] : ch.slice(0, PER_COUNTRY))];
  const seen = new Set<string>();
  return all
    .map((sug, i) => ({ sug, i, score: matchScore(query, sug.label) }))
    .sort((a, b) => b.score - a.score || (a.sug.country === first ? 0 : 1) - (b.sug.country === first ? 0 : 1) || a.i - b.i)
    .map((x) => x.sug)
    .filter((sug) => {
      const key = sug.label.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6)
    .map(({ id, label, street, postalCode, city, country, point }) => ({ id, label, street, postalCode, city, country, point }));
}
