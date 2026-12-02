/**
 * Country of a position (founder's bug report, 02/12/2026: in Viry, France, next to Geneva, the app switched to
 * Switzerland and CHF because Geneva was the nearest served city). The country now comes from the real address
 * (reverse geocoding: Apple on the iPhone, OpenStreetMap on the web), or from the real border when offline; the
 * nearest served city is then chosen inside that country. Pure and tested.
 */
import type { Country, GeoPoint } from '@/domain/types';

import { LIECHTENSTEIN, SWITZERLAND } from './swissBorder';

function inRing(p: GeoPoint, ring: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > p.lat !== yj > p.lat && p.lng < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** From the border alone (offline fallback): Switzerland or Liechtenstein → CH (francs), anywhere else → FR. */
export function countryAt(p: GeoPoint): Country {
  return inRing(p, SWITZERLAND) || inRing(p, LIECHTENSTEIN) ? 'CH' : 'FR';
}

/** ISO country code of an address → the app's country (Liechtenstein pays in francs). */
export function countryFromIso(code: string | null | undefined): Country | undefined {
  const c = (code ?? '').toLowerCase();
  if (c === 'fr' || c === 'mc') return 'FR';
  if (c === 'ch' || c === 'li') return 'CH';
  return undefined;
}

export type FoundAddress = { country?: Country; street?: string; postalCode?: string; city?: string };

/** OpenStreetMap Nominatim reverse result (format=jsonv2, addressdetails=1). */
export function addressFromNominatim(json: unknown): FoundAddress {
  const a = (json as { address?: Record<string, string> } | null)?.address ?? {};
  const street = [a.house_number, a.road ?? a.pedestrian ?? a.living_street].filter(Boolean).join(' ') || undefined;
  return {
    country: countryFromIso(a.country_code),
    street,
    postalCode: a.postcode,
    city: a.city ?? a.town ?? a.village ?? a.municipality,
  };
}

/** Apple reverse geocoding (expo-location reverseGeocodeAsync). */
export function addressFromApple(r: { isoCountryCode?: string | null; streetNumber?: string | null; street?: string | null; postalCode?: string | null; city?: string | null } | undefined): FoundAddress {
  if (!r) return {};
  const street = [r.streetNumber, r.street].filter(Boolean).join(' ') || undefined;
  return { country: countryFromIso(r.isoCountryCode), street, postalCode: r.postalCode ?? undefined, city: r.city ?? undefined };
}

/** "12 Rue X, 74580 Viry" (or what is known). */
export function addressLabel(a: FoundAddress): string | undefined {
  const place = [a.postalCode, a.city].filter(Boolean).join(' ');
  return [a.street, place].filter(Boolean).join(', ') || undefined;
}
