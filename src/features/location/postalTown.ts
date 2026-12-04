/**
 * The town of a postal code (founder's request, 03/12/2026: « 74580 » must read « Viry », not the nearest city we
 * list, Annecy). Same official directories as the address suggestions, no key:
 *  * France: Géoplateforme municipalities of that postcode; a code shared by several towns (74160: Saint-Julien,
 *    Collonges, Beaumont…) gives the most populated one;
 *  * Switzerland and Liechtenstein: geo.admin.ch postcode search (« 1003 - Lausanne », « 9490 - Vaduz »).
 *  * the other served countries (Europe, 04/12/2026): Photon (OpenStreetMap) postcode places of that country
 *    (« 10115 » → Berlin, « 00-950 » → Warszawa, « LV-1050 » → Rīga); a Portuguese code missing from the map is
 *    looked up by its first 4 digits.
 * The town's centre also replaces the rough postal-code position. Pure and tested.
 */
import type { Country, GeoPoint } from '@/domain/types';

export type PostalTown = { town: string; point?: GeoPoint };

export function postalTownUrl(code: string, country: Country): string {
  const c = encodeURIComponent(code);
  if (country === 'FR') return `https://data.geopf.fr/geocodage/search?q=${c}&type=municipality&limit=20`;
  if (country === 'CH') return `https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=${c}&type=locations&origins=zipcode&limit=5`;
  return `https://photon.komoot.io/api/?q=${c}&osm_tag=place:postcode&limit=15`;
}

/** Further lookups when the first finds nothing: a Portuguese code by its first 4 digits (1000-001 → 1000). */
export function postalTownFallbackUrl(code: string, country: Country): string | undefined {
  return country === 'PT' && /^\d{4}-\d{3}$/.test(code) ? postalTownUrl(code.slice(0, 4), country) : undefined;
}

/** A postal code without spaces, hyphens or its country prefix, for comparing (« LV-1050 » = « 1050 »). */
const bare = (code: string) => code.toUpperCase().replace(/^(LV|LT|L)-/, '').replace(/[\s-]/g, '');

type PhotonFeature = { properties?: { name?: string; postcode?: string; city?: string; county?: string; countrycode?: string }; geometry?: { coordinates?: [number, number] } };

/** Photon postcode places → the town of the code in that country (a shorter code matches its first digits). */
export function townFromPhoton(json: unknown, code: string, country: Country): PostalTown | undefined {
  const want = bare(code);
  for (const f of (json as { features?: PhotonFeature[] } | null)?.features ?? []) {
    const p = f.properties ?? {};
    if ((p.countrycode ?? '').toUpperCase() !== country) continue;
    const got = bare(p.postcode ?? p.name ?? '');
    if (!got || !(got === want || (want.length < got.length && got.startsWith(want)))) continue;
    const town = p.city ?? p.county;
    if (!town) continue;
    const c = f.geometry?.coordinates;
    return { town, point: c ? { lat: c[1], lng: c[0] } : undefined };
  }
  return undefined;
}

type GeopfFeature = { properties?: { name?: string; city?: string; postcode?: string; population?: number }; geometry?: { coordinates?: [number, number] } };

export function townFromGeopf(json: unknown, code: string): PostalTown | undefined {
  const features = ((json as { features?: GeopfFeature[] } | null)?.features ?? []).filter((f) => f.properties?.postcode === code);
  const best = [...features].sort((a, b) => (b.properties?.population ?? 0) - (a.properties?.population ?? 0))[0];
  const town = best?.properties?.name ?? best?.properties?.city;
  if (!town) return undefined;
  const c = best.geometry?.coordinates;
  return { town, point: c ? { lat: c[1], lng: c[0] } : undefined };
}

type GeoAdminResult = { attrs?: { label?: string; lat?: number; lon?: number } };

export function townFromGeoAdmin(json: unknown, code: string): PostalTown | undefined {
  for (const r of (json as { results?: GeoAdminResult[] } | null)?.results ?? []) {
    const label = (r.attrs?.label ?? '').replace(/<[^>]*>/g, '').trim(); // « 1003 - Lausanne »
    const m = label.match(/^(\d{4})\s*-\s*(.+)$/);
    if (!m || m[1] !== code) continue;
    const { lat, lon } = r.attrs ?? {};
    return { town: m[2].trim(), point: typeof lat === 'number' && typeof lon === 'number' ? { lat, lng: lon } : undefined };
  }
  return undefined;
}
