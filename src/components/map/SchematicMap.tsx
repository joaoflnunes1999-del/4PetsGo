import { useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { Tappable, Text } from '@/components/ui';
import { fitView, panView, toScreen, viewRadiusKm, type MapView2D } from '@/features/location/map';
import { pinOffsets } from '@/features/sitters/pinSpread';
import { colors, themedStyles } from '@/theme';

import { MeDot, PawPin } from './PawPin';
import type { SitterMapProps } from './types';

const BLOCK = 140; // spacing of the decorative street grid, px

/**
 * Web map without a Google Maps key (demo, E2E): the map is drawn schematically
 * (land, streets, water) and can be dragged; pins keep their real relative positions. iOS uses Apple Plans.
 */
export function SchematicMap({ me, center, centerLabel, pins, selectedId, onSelect, onRegionChange }: SitterMapProps) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<MapView2D>();
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  // Drag to pan: plain responder handlers (no refs read during render).
  const start = useRef({ x: 0, y: 0 });
  const handlers = {
    // Capture phase: the map takes over from the tap layer or a pin as soon as the finger moves.
    onMoveShouldSetResponderCapture: (e: GestureResponderEvent) =>
      Math.abs(e.nativeEvent.pageX - start.current.x) + Math.abs(e.nativeEvent.pageY - start.current.y) > 6,
    onStartShouldSetResponderCapture: (e: GestureResponderEvent) => {
      start.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
      return false;
    },
    onResponderMove: (e: GestureResponderEvent) => setDrag({ x: e.nativeEvent.pageX - start.current.x, y: e.nativeEvent.pageY - start.current.y }),
    onResponderRelease: (e: GestureResponderEvent) => {
      const dx = e.nativeEvent.pageX - start.current.x;
      const dy = e.nativeEvent.pageY - start.current.y;
      setDrag({ x: 0, y: 0 });
      if (!view) return;
      const next = panView(view, dx, dy);
      setView(next);
      onRegionChange?.({ center: next.center, radiusKm: viewRadiusKm(next, size.w, size.h) });
    },
    onResponderTerminationRequest: () => false,
    onResponderTerminate: () => setDrag({ x: 0, y: 0 }),
  };

  const onLayout = (w: number, h: number) => {
    setSize({ w, h });
    if (!view && w && h) setView(fitView([me ?? center, ...pins.map((p) => p.location)], w, h, 70));
  };

  const shown = view ? panView(view, drag.x, drag.y) : undefined;
  const at = (p: { lat: number; lng: number }) => (shown ? toScreen(p, shown, size.w, size.h) : undefined);
  // The street grid moves with the map (offset modulo the block size).
  const anchor = at(center);
  const ox = anchor ? (((anchor.x % BLOCK) + BLOCK) % BLOCK) - BLOCK : 0;
  const oy = anchor ? (((anchor.y % BLOCK) + BLOCK) % BLOCK) - BLOCK : 0;
  const cols = Math.ceil(size.w / BLOCK) + 2;
  const rows = Math.ceil(size.h / BLOCK) + 2;
  const mePos = me ? at(me) : undefined;
  // Pet Sitters at the same place: pins side by side (10/12/2026).
  const spread = pinOffsets(pins);

  return (
    <View
      style={[StyleSheet.absoluteFill, styles.land]}
      onLayout={(e) => onLayout(e.nativeEvent.layout.width, e.nativeEvent.layout.height)}
      testID="sitter-map"
      {...handlers}>
      <Tappable accessibilityRole="none" style={() => StyleSheet.absoluteFill} onPress={() => onSelect(undefined)} />
      {Array.from({ length: rows }).map((_, i) => (
        <View key={`h${i}`} pointerEvents="none" style={[styles.road, { left: 0, right: 0, top: oy + i * BLOCK, height: i % 2 ? 4 : 8 }]} />
      ))}
      {Array.from({ length: cols }).map((_, i) => (
        <View key={`v${i}`} pointerEvents="none" style={[styles.road, { top: 0, bottom: 0, left: ox + i * BLOCK, width: i % 2 ? 4 : 8 }]} />
      ))}
      {anchor ? (
        <Text variant="displayS" pointerEvents="none" style={[styles.cityLabel, { left: anchor.x - 60, top: anchor.y - 48 }]}>
          {centerLabel}
        </Text>
      ) : null}

      {mePos ? (
        <View pointerEvents="none" style={[styles.abs, { left: mePos.x - 13, top: mePos.y - 13 }]}>
          <MeDot />
        </View>
      ) : null}
      {pins.map((p) => {
        const at0 = at(p.location);
        if (!at0) return null;
        const d = spread.get(p.id);
        const pos = d ? { x: at0.x + d.x, y: at0.y + d.y } : at0;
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
    </View>
  );
}

const styles = themedStyles(() => ({
  land: { backgroundColor: colors.mapLand, overflow: 'hidden' },
  road: { position: 'absolute', backgroundColor: colors.mapRoad, opacity: 0.9 },
  cityLabel: { position: 'absolute', width: 120, textAlign: 'center', color: colors.text, opacity: 0.6 },
  abs: { position: 'absolute' },
}));
