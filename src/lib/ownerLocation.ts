import * as Location from 'expo-location';
import { Platform } from 'react-native';

import type { OwnerLocation } from '@/domain/types';
import { nearestCity } from '@/features/location/map';
import { parsePostalCode } from '@/features/location/postalCode';
import { CITIES } from '@/features/sitters/cities';

export type LocationResult = { ok: true; location: OwnerLocation; cityId: string } | { ok: false; error: string };

/** Asks for "when in use" location permission (justified in app.json) and reads the current position. */
export async function locateWithGps(): Promise<LocationResult> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      return { ok: false, error: 'Localisation refusée. Ajoutez votre adresse, ou autorisez 4PetsGo dans les Réglages.' };
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const point = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    const city = nearestCity(point, CITIES);
    return { ok: true, location: { ...point, source: 'gps', label: 'Ma position' }, cityId: city.id };
  } catch {
    return { ok: false, error: 'Impossible d’obtenir votre position. Ajoutez votre adresse.' };
  }
}

/**
 * Position of a typed address (street + postal code). iOS geocodes it with Apple's service; when that is
 * unavailable (web, offline, not found) the postal code's approximate position is used. The nearest served
 * city sets the country and currency.
 */
export async function locateAddress(street: string, postalCode: string): Promise<LocationResult> {
  const pc = parsePostalCode(postalCode);
  if (!pc.ok) return { ok: false, error: pc.error };
  const label = street.trim() ? `${street.trim()}, ${pc.code}` : pc.code;
  let point = pc.approx;
  if (Platform.OS !== 'web') {
    try {
      const [hit] = await Location.geocodeAsync(`${street.trim()} ${pc.code} ${pc.country === 'FR' ? 'France' : 'Suisse'}`.trim());
      if (hit) point = { lat: hit.latitude, lng: hit.longitude };
    } catch {
      // keep the postal-code position
    }
  }
  const city = nearestCity(point, CITIES.filter((c) => c.country === pc.country));
  return { ok: true, location: { ...point, source: 'address', label }, cityId: city.id };
}
