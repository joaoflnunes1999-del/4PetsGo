import * as Location from 'expo-location';
import { Platform } from 'react-native';

import type { City, OwnerLocation } from '@/domain/types';
import { nearestCity } from '@/features/location/map';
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
 * Position of a typed address. iOS geocodes it with Apple's service; when geocoding is unavailable
 * (web, offline, address not found) the city centre is used, which is enough to rank nearby sitters.
 */
export async function locateAddress(street: string, city: City): Promise<OwnerLocation> {
  const label = street.trim() ? `${street.trim()}, ${city.name}` : city.name;
  if (Platform.OS !== 'web' && street.trim()) {
    try {
      const [hit] = await Location.geocodeAsync(`${street.trim()}, ${city.name}, ${city.country === 'FR' ? 'France' : 'Suisse'}`);
      if (hit) return { lat: hit.latitude, lng: hit.longitude, source: 'address', label };
    } catch {
      // fall back to the city centre
    }
  }
  return { lat: city.lat, lng: city.lng, source: 'address', label };
}
