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

const DEG = Math.PI / 180;
const EARTH_KM = 6371;
const fromMercY = (y: number) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / DEG;

/** A pannable 2D view of the map (web): centre and scale in pixels per radian. */
export type MapView2D = { center: GeoPoint; scale: number };

/** View that fits every point in a width × height box with a padding (same framing as projectPoints). */
export function fitView(points: GeoPoint[], width: number, height: number, padding: number): MapView2D {
  const xs = points.map((p) => p.lng);
  const ys = points.map((p) => mercY(p.lat));
  const spanX = Math.max((Math.max(...xs) - Math.min(...xs)) * DEG, 0.002);
  const spanY = Math.max(Math.max(...ys) - Math.min(...ys), 0.002);
  const scale = Math.min((width - 2 * padding) / spanX, (height - 2 * padding) / spanY);
  const center = { lng: (Math.max(...xs) + Math.min(...xs)) / 2, lat: fromMercY((Math.max(...ys) + Math.min(...ys)) / 2) };
  return { center, scale };
}

/** Screen position of a point in a view (north up, east right). */
export function toScreen(p: GeoPoint, v: MapView2D, width: number, height: number) {
  return { x: width / 2 + (p.lng - v.center.lng) * DEG * v.scale, y: height / 2 + (mercY(v.center.lat) - mercY(p.lat)) * v.scale };
}

/** Dragging the map by (dx, dy) pixels moves its centre the other way. */
export function panView(v: MapView2D, dx: number, dy: number): MapView2D {
  return { scale: v.scale, center: { lng: v.center.lng - dx / v.scale / DEG, lat: fromMercY(mercY(v.center.lat) + dy / v.scale) } };
}

/** Radius (km) of the largest circle visible in the view. */
export function viewRadiusKm(v: MapView2D, width: number, height: number): number {
  return ((Math.min(width, height) / 2) * EARTH_KM * Math.cos(v.center.lat * DEG)) / v.scale;
}

/** Radius (km) of a react-native-maps region. */
export const regionRadiusKm = (r: { latitude: number; latitudeDelta: number; longitudeDelta: number }) =>
  (Math.min(r.latitudeDelta * 111, r.longitudeDelta * 111 * Math.cos(r.latitude * DEG)) / 2);

/** True when the visible area differs enough from the current search to offer "Rechercher dans cette zone". */
export function areaChanged(current: { center: GeoPoint; radiusKm: number }, next: { center: GeoPoint; radiusKm: number }) {
  return distanceKm(current.center, next.center) > Math.max(0.3, current.radiusKm * 0.15) || Math.abs(next.radiusKm - current.radiusKm) > current.radiusKm * 0.25;
}
