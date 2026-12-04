import * as Location from 'expo-location';
import { Platform } from 'react-native';

import type { Country, OwnerLocation } from '@/domain/types';
import { countryName } from '@/features/locale/countries';
import { addressFromApple, addressLabel, countryAt, type FoundAddress } from '@/features/location/country';
import { nearestCity } from '@/features/location/map';
import { nearestReverse, reverseFromGeoAdmin, reverseFromGeopf, reverseFromPhoton, reverseUrls, type AddressSuggestion } from '@/features/location/addressSearch';
import { parsePostalCode } from '@/features/location/postalCode';
import { lookupPostalTown } from '@/lib/addressSearch';
import { CITIES } from '@/features/sitters/cities';

export type LocationResult = { ok: true; location: OwnerLocation; cityId: string; address?: FoundAddress } | { ok: false; error: string };

/**
 * The real address of a position: Apple's reverse geocoding on the iPhone; on the web, the official directories
 * (Géoplateforme for France, geo.admin.ch for Switzerland and Liechtenstein) and, for the other served countries
 * (04/12/2026), Photon (OpenStreetMap); one request each, in parallel, when the member taps "Utiliser ma position";
 * the nearer answer wins. OpenStreetMap's Nominatim was dropped on 03/12/2026:
 * its rules forbid app-scale use and it began refusing our requests. Never more than a few seconds; undefined offline.
 */
async function reverseGeocode(point: { lat: number; lng: number }): Promise<FoundAddress | undefined> {
  try {
    if (Platform.OS !== 'web') {
      const [hit] = await Location.reverseGeocodeAsync({ latitude: point.lat, longitude: point.lng });
      return addressFromApple(hit);
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const urls = reverseUrls(point);
    const get = (u: string) =>
      fetch(u, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : undefined))
        .catch(() => undefined);
    const [fr, ch, eu] = await Promise.all([get(urls.fr), get(urls.ch), get(urls.eu)]);
    clearTimeout(timer);
    const hit = nearestReverse(reverseFromGeopf(fr), reverseFromGeoAdmin(ch, point), reverseFromPhoton(eu, point));
    return hit ? { country: hit.country, street: hit.street, postalCode: hit.postalCode, city: hit.city } : undefined;
  } catch {
    return undefined;
  }
}

/** Asks for "when in use" location permission (justified in app.json) and reads the current position. */
export async function locateWithGps(): Promise<LocationResult> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      return { ok: false, error: 'Localisation refusée. Ajoutez votre adresse, ou autorisez 4PetsGo dans les Réglages.' };
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    // The country of the real address (or of the border, offline), then the nearest served city in that country:
    // in Viry, next to Geneva, the member stays in France and pays in euros.
    const address = await reverseGeocode(point);
    const country = address?.country ?? countryAt(point);
    const city = nearestCity(point, CITIES.filter((c) => c.country === country));
    const label = (address && addressLabel(address)) ?? 'Ma position';
    return { ok: true, location: { ...point, source: 'gps', label, town: address?.city }, cityId: city.id, address };
  } catch {
    return { ok: false, error: 'Impossible d’obtenir votre position. Ajoutez votre adresse.' };
  }
}

/**
 * Position of a typed address (street + postal code, in the country the member chose). iOS geocodes it with Apple's
 * service; when that is unavailable (web, offline, not found) the postal code's town or approximate position is
 * used. The nearest served city of that country sets the minimum prices and the currency.
 */
export async function locateAddress(street: string, postalCode: string, country?: Country): Promise<LocationResult> {
  const pc = parsePostalCode(postalCode, country);
  if (!pc.ok) return { ok: false, error: pc.error };
  // The town of the postal code (« 74580 » → Viry), whose centre is closer than the rough postal-code position.
  const found = await lookupPostalTown(pc.code, pc.country);
  const label = street.trim() ? `${street.trim()}, ${pc.code}` : found ? `${pc.code} ${found.town}` : pc.code;
  let point = found?.point ?? pc.approx;
  if (Platform.OS !== 'web') {
    try {
      const [hit] = await Location.geocodeAsync(`${street.trim()} ${pc.code} ${countryName(pc.country)}`.trim());
      if (hit) point = { lat: hit.latitude, lng: hit.longitude };
    } catch {
      // keep the postal-code position
    }
  }
  const city = nearestCity(point, CITIES.filter((c) => c.country === pc.country));
  return {
    ok: true,
    location: { ...point, source: 'address', label, town: found?.town },
    cityId: city.id,
    address: { country: pc.country, street: street.trim() || undefined, postalCode: pc.code, city: found?.town },
  };
}

/** A suggestion chosen in the address search: exact position and country (hence currency) from the directory. */
export function placeFromSuggestion(s: AddressSuggestion): Extract<LocationResult, { ok: true }> {
  const city = nearestCity(s.point, CITIES.filter((c) => c.country === s.country));
  return {
    ok: true,
    location: { ...s.point, source: 'address', label: s.label, town: s.city },
    cityId: city.id,
    address: { country: s.country, street: s.street, postalCode: s.postalCode, city: s.city },
  };
}
