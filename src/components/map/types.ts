import type { GeoPoint } from '@/domain/types';

export type MapPinData = { id: string; location: GeoPoint; label: string };

export type SitterMapProps = {
  /** Owner position; undefined while unknown (the map is then blurred by the screen). */
  me?: GeoPoint;
  /** Fallback centre (owner's city) when the position is unknown. */
  center: GeoPoint;
  centerLabel: string;
  pins: MapPinData[];
  selectedId?: string;
  onSelect: (id: string | undefined) => void;
  /** Called after the user moves or zooms the map, with the visible area. */
  onRegionChange?: (area: { center: GeoPoint; radiusKm: number }) => void;
};
