import MapView, { Marker } from 'react-native-maps';
import { StyleSheet } from 'react-native';

import { fitRegion, regionRadiusKm } from '@/features/location/map';
import { pinOffsets } from '@/features/sitters/pinSpread';

import { MeDot, PawPin } from './PawPin';
import type { SitterMapProps } from './types';

/** iOS / Android: the system map (Apple Plans on iPhone, no API key) with paw pins. */
export function SitterMap({ me, center, pins, selectedId, onSelect, onRegionChange }: SitterMapProps) {
  const points = [me ?? center, ...pins.map((p) => p.location)];
  const spread = pinOffsets(pins);
  return (
    <MapView
      style={StyleSheet.absoluteFill}
      initialRegion={fitRegion(points)}
      showsPointsOfInterests={false}
      onPress={() => onSelect(undefined)}
      onRegionChangeComplete={(r, details) => {
        // Only gestures (pan / pinch) offer "Rechercher dans cette zone", not the initial framing.
        if (details?.isGesture === false) return;
        onRegionChange?.({ center: { lat: r.latitude, lng: r.longitude }, radiusKm: regionRadiusKm(r) });
      }}
      testID="sitter-map">
      {me ? (
        <Marker coordinate={{ latitude: me.lat, longitude: me.lng }} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <MeDot />
        </Marker>
      ) : null}
      {pins.map((p) => (
        <Marker
          key={p.id}
          coordinate={{ latitude: p.location.lat, longitude: p.location.lng }}
          anchor={{ x: 0.5, y: 1 }}
          // Pet Sitters at the same place: pins side by side (10/12/2026).
          centerOffset={spread.get(p.id)}
          onPress={(e) => {
            e.stopPropagation();
            onSelect(p.id);
          }}
          accessibilityLabel={p.label}
          testID={`pin-${p.id}`}>
          <PawPin selected={p.id === selectedId} />
        </Marker>
      ))}
    </MapView>
  );
}
