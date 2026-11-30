import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Tappable, Text } from '@/components/ui';
import { projectPoints } from '@/features/location/map';
import { colors } from '@/theme';

import { MeDot, PawPin } from './PawPin';
import type { SitterMapProps } from './types';

/**
 * Web preview only: map tiles cannot load in the preview page, so the map is drawn schematically
 * (land, blocks, roads, a park and water) with pins at their real relative positions. iOS uses Apple Plans.
 */
export function SitterMap({ me, center, centerLabel, pins, selectedId, onSelect }: SitterMapProps) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const points = [me ?? center, ...pins.map((p) => p.location)];
  const projected = size.w ? projectPoints(points, size.w, size.h, 70) : [];
  const [mePos, ...pinPos] = projected;
  return (
    <Tappable
      accessibilityRole="none"
      style={() => [StyleSheet.absoluteFill, styles.land]}
      onPress={() => onSelect(undefined)}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      testID="sitter-map">
      {/* Decorative city fabric */}
      {/* Water and park stay in the outer margin, where no pin can be drawn (pins keep a 70 px padding). */}
      <View style={[styles.water, { width: 170, height: 150, right: -110, top: size.h * 0.3 }]} />
      <View style={[styles.park, { width: 60, height: 120, left: -10, bottom: 40 }]} />
      {Array.from({ length: 9 }).map((_, i) => (
        <View key={`h${i}`} style={[styles.road, { left: 0, right: 0, top: (size.h / 9) * i + 18, height: i % 3 === 1 ? 7 : 3 }]} />
      ))}
      {Array.from({ length: 6 }).map((_, i) => (
        <View key={`v${i}`} style={[styles.road, { top: 0, bottom: 0, left: (size.w / 6) * i + 24, width: i % 2 === 1 ? 7 : 3 }]} />
      ))}
      <View style={[styles.road, styles.avenue, { width: size.w * 1.4, left: -size.w * 0.2, top: size.h * 0.52 }]} />
      <Text variant="displayS" style={[styles.cityLabel, { top: size.h * 0.4 }]}>
        {centerLabel}
      </Text>

      {mePos && me ? (
        <View style={[styles.abs, { left: mePos.x - 13, top: mePos.y - 13 }]}>
          <MeDot />
        </View>
      ) : null}
      {pins.map((p, i) => {
        const pos = pinPos[i];
        if (!pos) return null;
        const selected = p.id === selectedId;
        return (
          <Tappable
            key={p.id}
            accessibilityRole="button"
            accessibilityLabel={p.label}
            onPress={() => onSelect(p.id)}
            style={[styles.abs, { left: pos.x - (selected ? 23 : 20), top: pos.y - (selected ? 56 : 50), zIndex: selected ? 2 : 1 }]}
            testID={`pin-${p.id}`}>
            <PawPin selected={selected} />
          </Tappable>
        );
      })}
    </Tappable>
  );
}

const styles = StyleSheet.create({
  land: { backgroundColor: colors.mapLand, overflow: 'hidden' },
  water: { position: 'absolute', backgroundColor: colors.mapWater, borderRadius: 120, transform: [{ rotate: '-25deg' }] },
  park: { position: 'absolute', backgroundColor: colors.mapPark, borderRadius: 16 },
  road: { position: 'absolute', backgroundColor: colors.mapRoad, opacity: 0.9 },
  avenue: { height: 10, transform: [{ rotate: '-18deg' }] },
  cityLabel: { position: 'absolute', alignSelf: 'center', color: colors.text, opacity: 0.85 },
  abs: { position: 'absolute' },
});
