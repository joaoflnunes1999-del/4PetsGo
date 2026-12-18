import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { distanceKm } from '@/features/sitters/geo';
import { pinOffsets } from '@/features/sitters/pinSpread';
import { colors, mapTint, themedStyles, themeMode } from '@/theme';

import { SchematicMap } from './SchematicMap';
import type { SitterMapProps } from './types';

/**
 * Search map of the web app (founder's decision, 02/12/2026): MapLibre GL JS with the free OpenFreeMap tiles
 * (OpenStreetMap data, no key, no account, commercial use allowed). MapLibre is served from the app's own domain
 * (public/vendor/maplibre, copied from the npm package) and loaded only when the map is shown. Same behaviour as
 * Apple Plans on the iPhone: paw pins (green, gold when selected), the Owner's blue dot, a tap on a pin opens its
 * card, a tap on the map closes it, moving or zooming offers "Rechercher dans cette zone". If MapLibre or the tiles
 * cannot load, the schematic map takes over.
 */

const MAPLIBRE = '/vendor/maplibre/maplibre-gl.mjs';
const MAPLIBRE_CSS = '/vendor/maplibre/maplibre-gl.css';
/** The name layers of the positron style (road shields keep their own colours). */
const MAP_LABEL_LAYERS = [
  'waterway_line_label', 'water_name_point_label', 'water_name_line_label', 'highway-name-path', 'highway-name-minor', 'highway-name-major',
  'airport', 'label_other', 'label_village', 'label_town', 'label_state', 'label_city', 'label_city_capital', 'label_country_3', 'label_country_2', 'label_country_1',
];

export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';

// Minimal typing of the MapLibre API used here.
type LngLat = { lng: number; lat: number };
type MlMap = {
  on(ev: string, fn: (e: { originalEvent?: unknown }) => void): void;
  once(ev: string, fn: () => void): void;
  getBounds(): { getNorthEast(): LngLat };
  getCenter(): LngLat;
  fitBounds(b: [[number, number], [number, number]], opts: Record<string, unknown>): void;
  remove(): void;
};
type MlMarker = { setLngLat(p: [number, number]): MlMarker; addTo(m: MlMap): MlMarker; remove(): void; getElement(): HTMLElement };
type MapLibre = {
  Map: new (opts: Record<string, unknown>) => MlMap;
  Marker: new (opts: Record<string, unknown>) => MlMarker;
  NavigationControl: new (opts?: Record<string, unknown>) => unknown;
  AttributionControl: new (opts?: Record<string, unknown>) => unknown;
};

let loading: Promise<MapLibre> | undefined;
function loadMapLibre(): Promise<MapLibre> {
  loading ??= (async () => {
    if (!document.querySelector(`link[href="${MAPLIBRE_CSS}"]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = MAPLIBRE_CSS;
      document.head.appendChild(link);
    }
    // A runtime import of our own file (kept out of the app bundle; Metro must not try to resolve it).
    const dynamicImport = new Function('u', 'return import(u)') as (u: string) => Promise<{ default?: MapLibre } & MapLibre>;
    const mod = await dynamicImport(MAPLIBRE);
    return (mod.default ?? mod) as MapLibre;
  })().catch((e) => {
    loading = undefined;
    throw e;
  });
  return loading;
}

/** The app's paw pin (teardrop, white paw) as an SVG element. */
function pawPinElement(fill: string, size: number, label: string, testId: string): HTMLElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.setAttribute('aria-label', label);
  el.setAttribute('data-testid', testId);
  el.style.cssText = `width:${size}px;height:${Math.round(size * 1.25)}px;padding:0;border:0;background:none;cursor:pointer;`;
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${Math.round(size * 1.25)}" viewBox="0 0 40 50" style="display:block;filter:drop-shadow(0 2px 3px rgba(0,0,0,.25))"><path d="M20 49c-1-3-4-6-8-10A18 18 0 1 1 28 39c-4 4-7 7-8 10z" fill="${fill}" stroke="#ffffff" stroke-width="2"/><g fill="#ffffff"><ellipse cx="13" cy="15" rx="2.6" ry="3.4"/><ellipse cx="18" cy="11.5" rx="2.6" ry="3.4"/><ellipse cx="23" cy="11.5" rx="2.6" ry="3.4"/><ellipse cx="28" cy="15" rx="2.6" ry="3.4"/><path d="M20.5 17.5c-4 0-7.5 4.4-7.5 7.4 0 2.2 1.8 3.1 3.6 3.1 1.6 0 2.6-.9 3.9-.9s2.3.9 3.9.9c1.8 0 3.6-.9 3.6-3.1 0-3-3.5-7.4-7.5-7.4z"/></g></svg>`;
  return el;
}

function meDotElement(): HTMLElement {
  const el = document.createElement('div');
  el.setAttribute('data-testid', 'map-me');
  el.style.cssText = `box-sizing:border-box;width:20px;height:20px;border-radius:50%;background:${colors.meDot};border:3px solid #ffffff;box-shadow:0 0 0 6px rgba(47,128,237,.18),0 1px 3px rgba(0,0,0,.3);`;
  return el;
}

export function MapLibreSitterMap(props: SitterMapProps) {
  const { me, center, pins, selectedId, onSelect, onRegionChange } = props;
  // On the web, a View is a <div>: MapLibre draws into it.
  const host = useRef<HTMLElement | null>(null);
  const map = useRef<MlMap>(undefined);
  const lib = useRef<MapLibre>(undefined);
  const markers = useRef(new Map<string, MlMarker>());
  const meMarker = useRef<MlMarker>(undefined);
  const callbacks = useRef({ onSelect, onRegionChange });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    callbacks.current = { onSelect, onRegionChange };
  }, [onSelect, onRegionChange]);

  // The map itself, once.
  useEffect(() => {
    let alive = true;
    const hostAtMount = host.current;
    loadMapLibre()
      .then((ml) => {
        const hostEl = host.current;
        if (!alive || !hostEl) return;
        lib.current = ml;
        // MapLibre's CSS makes its container `position: relative`, which would undo the View's absolute fill:
        // the map gets its own inner box, sized by inline styles.
        const el = document.createElement('div');
        el.style.cssText = 'position:absolute;top:0;left:0;right:0;bottom:0;';
        hostEl.appendChild(el);
        const start = me ?? center;
        const m = new ml.Map({
          container: el,
          style: MAP_STYLE,
          center: [start.lng, start.lat],
          zoom: 12,
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
        });
        (m as unknown as { addControl(c: unknown, pos: string): void }).addControl(new ml.NavigationControl({ showCompass: false }), 'bottom-right');
        (m as unknown as { addControl(c: unknown, pos: string): void }).addControl(new ml.AttributionControl({ compact: true }), 'bottom-left');
        map.current = m;
        m.on('error', () => undefined); // a missing tile must not break the screen
        // Harmony with the app: the grey "positron" style tinted to the sage ground (founder's request, 02/12/2026).
        m.once('load', () => {
          const tint: [string, string, string][] = [
            ['background', 'background-color', mapTint.background],
            ['road_area_pier', 'fill-color', mapTint.background],
            ['landuse_residential', 'fill-color', mapTint.residential],
            ['building', 'fill-color', mapTint.building],
            ['park', 'fill-color', mapTint.park],
            ['landcover_wood', 'fill-color', mapTint.wood],
            ['water', 'fill-color', mapTint.water],
            // Roads keep the positron look by day; only the night recolours them.
            ...(themeMode() === 'dark' ? ([
            ['highway_major_inner', 'line-color', mapTint.road],
            ['highway_motorway_inner', 'line-color', mapTint.road],
            ['highway_motorway_bridge_inner', 'line-color', mapTint.road],
            ['highway_minor', 'line-color', mapTint.roadMinor],
            ['highway_major_subtle', 'line-color', mapTint.roadMinor],
            ['highway_motorway_subtle', 'line-color', mapTint.roadMinor],
            ['tunnel_motorway_inner', 'line-color', mapTint.roadMinor],
            ['tunnel_motorway_casing', 'line-color', mapTint.roadCasing],
            ['road_pier', 'line-color', mapTint.roadMinor],
            ['railway', 'line-color', mapTint.roadCasing],
            ['railway_transit', 'line-color', mapTint.roadCasing],
            ['railway_service', 'line-color', mapTint.roadCasing],
            ['railway_dashline', 'line-color', mapTint.roadMinor],
            ['railway_transit_dashline', 'line-color', mapTint.roadMinor],
            ['railway_service_dashline', 'line-color', mapTint.roadMinor],
            ['waterway', 'line-color', mapTint.water],
            ['boundary_2', 'line-color', mapTint.road],
            ['boundary_3', 'line-color', mapTint.road],
            ['highway_path', 'line-color', mapTint.roadMinor],
            ['highway_major_casing', 'line-color', mapTint.roadCasing],
            ['highway_motorway_casing', 'line-color', mapTint.roadCasing],
            ['highway_motorway_bridge_casing', 'line-color', mapTint.roadCasing],
            ] as [string, string, string][]) : []),
          ];
          const mm = m as unknown as { getLayer(id: string): unknown; setPaintProperty(id: string, p: string, v: string): void };
          for (const [layer, prop, value] of tint) if (mm.getLayer(layer)) mm.setPaintProperty(layer, prop, value);
          // Night: every place, street and water name in white on a dark halo (founder's request, 18/12/2026).
          if (themeMode() === 'dark') {
            for (const layer of MAP_LABEL_LAYERS) {
              if (!mm.getLayer(layer)) continue;
              mm.setPaintProperty(layer, 'text-color', mapTint.label);
              mm.setPaintProperty(layer, 'text-halo-color', mapTint.labelHalo);
            }
          }
        });
        m.on('click', () => callbacks.current.onSelect(undefined));
        // Only the member's own gestures offer "Rechercher dans cette zone" (not our fitBounds).
        let userMoved = false;
        m.on('movestart', (e) => (userMoved = !!e.originalEvent));
        m.on('moveend', () => {
          if (!userMoved) return;
          userMoved = false;
          const c = m.getCenter();
          const ne = m.getBounds().getNorthEast();
          const mid = { lat: c.lat, lng: c.lng };
          const radiusKm = Math.min(distanceKm(mid, { lat: ne.lat, lng: mid.lng }), distanceKm(mid, { lat: mid.lat, lng: ne.lng }));
          callbacks.current.onRegionChange?.({ center: mid, radiusKm });
        });
        m.once('load', () => alive && setReady(true));
        // Owner and sitters in view, as on the iPhone.
        const all = [start, ...pins.map((p) => p.location)];
        if (pins.length) {
          const lats = all.map((p) => p.lat);
          const lngs = all.map((p) => p.lng);
          m.fitBounds(
            [
              [Math.min(...lngs), Math.min(...lats)],
              [Math.max(...lngs), Math.max(...lats)],
            ],
            { padding: 60, maxZoom: 14, duration: 0 },
          );
        }
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      map.current?.remove();
      map.current = undefined;
      hostAtMount?.replaceChildren();
    };
    // The map is created once; pins and position are updated by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Owner's blue dot.
  useEffect(() => {
    const ml = lib.current;
    const m = map.current;
    if (!ml || !m) return;
    meMarker.current?.remove();
    meMarker.current = me ? new ml.Marker({ element: meDotElement() }).setLngLat([me.lng, me.lat]).addTo(m) : undefined;
  }, [me, ready]);

  // Paw pins: recreated when the results or the selection change (a handful of pins).
  useEffect(() => {
    const ml = lib.current;
    const m = map.current;
    if (!ml || !m) return;
    markers.current.forEach((mk) => mk.remove());
    markers.current.clear();
    // Pet Sitters at the same place: pins side by side, never one hidden under the other (10/12/2026).
    const spread = pinOffsets(pins);
    for (const p of pins) {
      const sel = p.id === selectedId;
      const el = pawPinElement(sel ? colors.mapPinSelected : colors.mapPin, sel ? 54 : 38, p.label, `pin-${p.id}`);
      if (sel) {
        // Clearly visible selection: bigger gold pin on a glowing halo (founder's request, 02/12/2026).
        el.style.zIndex = '3';
        el.style.position = 'relative';
        const halo = document.createElement('span');
        halo.style.cssText = `position:absolute;left:50%;bottom:-10px;width:64px;height:22px;margin-left:-32px;border-radius:50%;background:${colors.mapPinHalo};box-shadow:0 0 0 3px ${colors.mapPinSelected};pointer-events:none;z-index:-1;`;
        el.appendChild(halo);
      }
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        callbacks.current.onSelect(p.id);
      });
      markers.current.set(p.id, new ml.Marker({ element: el, anchor: 'bottom', offset: [spread.get(p.id)?.x ?? 0, spread.get(p.id)?.y ?? 0] }).setLngLat([p.location.lng, p.location.lat]).addTo(m));
    }
  }, [pins, selectedId, ready]);

  if (failed) return <SchematicMap {...props} />;
  return <View ref={host as never} style={styles.map} testID="sitter-map" />;
}

const styles = themedStyles(() => ({ map: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.mapLand } }));
