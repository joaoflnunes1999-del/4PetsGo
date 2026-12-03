/**
 * The town of a postal code (founder's request, 03/12/2026: « 74580 » must read « Viry », not the nearest city we
 * list, Annecy). Same official directories as the address suggestions, no key:
 *  * France: Géoplateforme municipalities of that postcode; a code shared by several towns (74160: Saint-Julien,
 *    Collonges, Beaumont…) gives the most populated one;
 *  * Switzerland and Liechtenstein: geo.admin.ch postcode search (« 1003 - Lausanne », « 9490 - Vaduz »).
 * The town's centre also replaces the rough postal-code position. Pure and tested.
 */
import type { Country, GeoPoint } from '@/domain/types';

export type PostalTown = { town: string; point?: GeoPoint };

export function postalTownUrl(code: string, country: Country): string {
  const c = encodeURIComponent(code);
  return country === 'FR'
    ? `https://data.geopf.fr/geocodage/search?q=${c}&type=municipality&limit=20`
    : `https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=${c}&type=locations&origins=zipcode&limit=5`;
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
