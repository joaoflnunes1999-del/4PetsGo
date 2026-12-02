import { GoogleSitterMap, hasGoogleMaps } from './GoogleSitterMap';
import { SchematicMap } from './SchematicMap';
import type { SitterMapProps } from './types';

/**
 * Search map of the web app: Google Maps when the public browser key is configured (EXPO_PUBLIC_GOOGLE_MAPS_KEY,
 * restricted to the app's domains), otherwise a schematic map (demo, E2E). The iPhone uses Apple Plans.
 */
export function SitterMap(props: SitterMapProps) {
  return hasGoogleMaps ? <GoogleSitterMap {...props} /> : <SchematicMap {...props} />;
}
