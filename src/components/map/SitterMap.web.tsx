import { GoogleSitterMap, hasGoogleMaps } from './GoogleSitterMap';
import { MapLibreSitterMap } from './MapLibreSitterMap';
import type { SitterMapProps } from './types';

/**
 * Search map of the web app: MapLibre on the free OpenFreeMap tiles (founder's decision, 02/12/2026), or Google
 * Maps if a browser key is ever configured (EXPO_PUBLIC_GOOGLE_MAPS_KEY). The iPhone keeps Apple Plans.
 * MapLibre falls back to the schematic map when it cannot load (offline).
 */
export function SitterMap(props: SitterMapProps) {
  return hasGoogleMaps ? <GoogleSitterMap {...props} /> : <MapLibreSitterMap {...props} />;
}
