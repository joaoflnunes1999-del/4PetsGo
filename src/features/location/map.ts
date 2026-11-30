import type { City, GeoPoint } from '@/domain/types';

import { distanceKm } from '@/features/sitters/geo';

/** Region that shows every point with a margin (react-native-maps `Region`). */
export function fitRegion(points: GeoPoint[], minDelta = 0.02, margin = 1.4) {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(minDelta, (maxLat - minLat) * margin),
    longitudeDelta: Math.max(minDelta, (maxLng - minLng) * margin),
  };
}

/** Web Mercator y for a latitude (radians-free unit). */
const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

/**
 * Projects points into a width × height box (equirectangular on x, Mercator on y), keeping the
 * aspect ratio and a padding in pixels. Used by the schematic web map.
 */
export function projectPoints(points: GeoPoint[], width: number, height: number, padding: number) {
  const xs = points.map((p) => p.lng);
  const ys = points.map((p) => mercY(p.lat));
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max((maxX - minX) * (Math.PI / 180), 1e-6);
  const spanY = Math.max(maxY - minY, 1e-6);
  const scale = Math.min((width - 2 * padding) / spanX, (height - 2 * padding) / spanY);
  const offX = (width - spanX * scale) / 2;
  const offY = (height - spanY * scale) / 2;
  return points.map((p) => ({
    x: offX + (p.lng - minX) * (Math.PI / 180) * scale,
    y: offY + (maxY - mercY(p.lat)) * scale,
  }));
}

/** The served city closest to a point (sets the owner's country and currency from a GPS position). */
export function nearestCity(point: GeoPoint, cities: readonly City[]): City {
  return cities.reduce((best, c) => (distanceKm(point, c) < distanceKm(point, best) ? c : best), cities[0]);
}
