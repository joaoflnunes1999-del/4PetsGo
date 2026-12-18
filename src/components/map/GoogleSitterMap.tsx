import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { distanceKm } from '@/features/sitters/geo';
import { pinOffsets } from '@/features/sitters/pinSpread';
import { colors, themedStyles } from '@/theme';

import type { SitterMapProps } from './types';

/**
 * Search map of the web app on Google Maps (founder's request, 01/12/2026). Paw pins (green, gold when selected),
 * a blue dot for the Owner, the same behaviour as Apple Plans on the iPhone: a tap on a pin opens its card, a tap
 * on the map closes it, moving or zooming offers "Rechercher dans cette zone". Needs the public browser key
 * EXPO_PUBLIC_GOOGLE_MAPS_KEY (restricted to the app's domains in Google Cloud).
 */

// Minimal typing of the Maps JavaScript API used here (no extra dependency).
type LatLng = { lat(): number; lng(): number };
type GMap = {
  fitBounds(b: unknown, padding?: number): void;
  getBounds(): { getNorthEast(): LatLng; getSouthWest(): LatLng } | undefined;
  getCenter(): LatLng | undefined;
  addListener(ev: string, fn: () => void): { remove(): void };
  setCenter(p: { lat: number; lng: number }): void;
  setZoom(z: number): void;
};
type GMarker = { setMap(m: GMap | null): void; setIcon(i: unknown): void; setZIndex(z: number): void; addListener(ev: string, fn: () => void): void };
type Maps = {
  Map: new (el: HTMLElement, opts: Record<string, unknown>) => GMap;
  Marker: new (opts: Record<string, unknown>) => GMarker;
  LatLngBounds: new () => { extend(p: { lat: number; lng: number }): void };
  Size: new (w: number, h: number) => unknown;
  Point: new (x: number, y: number) => unknown;
  SymbolPath: { CIRCLE: unknown };
};

const KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY;
export const hasGoogleMaps = !!KEY;

let loading: Promise<Maps> | undefined;
function loadMaps(): Promise<Maps> {
  const w = window as unknown as { google?: { maps?: Maps } };
  if (w.google?.maps) return Promise.resolve(w.google.maps);
  loading ??= new Promise<Maps>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY ?? '')}&v=weekly&language=fr`;
    s.async = true;
    s.onload = () => (w.google?.maps ? resolve(w.google.maps) : reject(new Error('maps')));
    s.onerror = () => {
      loading = undefined;
      reject(new Error('maps'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** The app's paw pin as an SVG image (teardrop, white paw). */
function pawPin(fill: string, size: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${Math.round(size * 1.25)}" viewBox="0 0 40 50"><path d="M20 49c-1-3-4-6-8-10A18 18 0 1 1 28 39c-4 4-7 7-8 10z" fill="${fill}" stroke="#ffffff" stroke-width="2"/><g fill="#ffffff"><ellipse cx="13" cy="15" rx="2.6" ry="3.4"/><ellipse cx="18" cy="11.5" rx="2.6" ry="3.4"/><ellipse cx="23" cy="11.5" rx="2.6" ry="3.4"/><ellipse cx="28" cy="15" rx="2.6" ry="3.4"/><path d="M20.5 17.5c-4 0-7.5 4.4-7.5 7.4 0 2.2 1.8 3.1 3.6 3.1 1.6 0 2.6-.9 3.9-.9s2.3.9 3.9.9c1.8 0 3.6-.9 3.6-3.1 0-3-3.5-7.4-7.5-7.4z"/></g></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function GoogleSitterMap({ me, center, pins, selectedId, onSelect, onRegionChange }: SitterMapProps) {
  // On the web, a View is a <div>: Google Maps draws into it.
  const host = useRef<HTMLElement | null>(null);
  const map = useRef<GMap>(undefined);
  const api = useRef<Maps>(undefined);
  const markers = useRef(new Map<string, GMarker>());
  const meMarker = useRef<GMarker>(undefined);
  const userMoved = useRef(false);
  const callbacks = useRef({ onSelect, onRegionChange });
  // Pins and the Owner's dot are drawn once the Maps script has loaded.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    callbacks.current = { onSelect, onRegionChange };
  }, [onSelect, onRegionChange]);

  // The map itself, once.
  useEffect(() => {
    let alive = true;
    loadMaps()
      .then((maps) => {
        const el = host.current;
        if (!alive || !el) return;
        api.current = maps;
        const m = new maps.Map(el, {
          center: me ?? center,
          zoom: 12,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
          gestureHandling: 'greedy',
          styles: [{ featureType: 'poi', stylers: [{ visibility: 'off' }] }],
        });
        map.current = m;
        m.addListener('click', () => callbacks.current.onSelect(undefined));
        m.addListener('dragstart', () => (userMoved.current = true));
        m.addListener('zoom_changed', () => (userMoved.current = true));
        m.addListener('idle', () => {
          if (!userMoved.current) return;
          userMoved.current = false;
          const b = m.getBounds();
          const c = m.getCenter();
          if (!b || !c) return;
          const mid = { lat: c.lat(), lng: c.lng() };
          const ne = b.getNorthEast();
          const radiusKm = Math.min(distanceKm(mid, { lat: ne.lat(), lng: mid.lng }), distanceKm(mid, { lat: mid.lat, lng: ne.lng() }));
          callbacks.current.onRegionChange?.({ center: mid, radiusKm });
        });
        // Owner and sitters in view, as on the iPhone.
        const bounds = new maps.LatLngBounds();
        [me ?? center, ...pins.map((p) => p.location)].forEach((p) => bounds.extend(p));
        if (pins.length) m.fitBounds(bounds, 60);
        userMoved.current = false;
        setReady(true);
      })
      .catch(() => {
        // No network or key refused: the screen keeps working with the list view.
      });
    return () => {
      alive = false;
    };
    // The map is created once; pins and position are updated by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Owner's blue dot.
  useEffect(() => {
    const maps = api.current;
    const m = map.current;
    if (!maps || !m) return;
    meMarker.current?.setMap(null);
    meMarker.current = me
      ? new maps.Marker({
          map: m,
          position: me,
          clickable: false,
          zIndex: 1,
          icon: { path: maps.SymbolPath.CIRCLE, scale: 8, fillColor: '#2F80ED', fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 3 },
        })
      : undefined;
  }, [me, ready]);

  // Paw pins (recreated when the results change, recoloured when the selection changes).
  useEffect(() => {
    const maps = api.current;
    const m = map.current;
    if (!maps || !m) return;
    markers.current.forEach((mk) => mk.setMap(null));
    markers.current.clear();
    for (const p of pins) {
      const mk = new maps.Marker({ map: m, position: p.location, title: p.label, zIndex: 2 });
      mk.addListener('click', () => callbacks.current.onSelect(p.id));
      markers.current.set(p.id, mk);
    }
  }, [pins, ready]);

  useEffect(() => {
    const maps = api.current;
    if (!maps) return;
    // Pet Sitters at the same place: pins side by side (10/12/2026), by moving each icon's anchor.
    const spread = pinOffsets(pins);
    markers.current.forEach((mk, id) => {
      const d = spread.get(id) ?? { x: 0, y: 0 };
      const sel = id === selectedId;
      const size = sel ? 46 : 38;
      mk.setIcon({ url: pawPin(sel ? colors.mapPinSelected : colors.mapPin, size), scaledSize: new maps.Size(size, size * 1.25), anchor: new maps.Point(size / 2 - d.x, size * 1.25 - d.y) });
      mk.setZIndex(sel ? 3 : 2);
    });
  }, [selectedId, pins, ready]);

  return <View ref={host as never} style={styles.map} testID="google-map" />;
}

const styles = themedStyles(() => ({ map: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.mapLand } }));
