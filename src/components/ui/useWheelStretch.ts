import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';

import { rubberBand } from '@/features/motion/rubber';

const WHEEL_DAMPING = 0.3;
const MAX_STRETCH_BASE = 360;
export const EDGE_SPRING = { damping: 18, stiffness: 180, mass: 0.8 } as const;

type Scrollable = { getScrollableNode?: () => HTMLElement | null } | null;

/**
 * Web, mouse wheel and trackpad (UX law 4, motion rule 9): past the start or the end of a list, the content stretches
 * like a rubber band and springs back once the wheel stops. The iPhone (and touch screens) keep their native bounce.
 * `axis`: 'y' for a list, 'x' for a row or a carousel. Writes into `offset` (pt, + = towards the start).
 */
export function useWheelStretch(scroller: { current: unknown }, axis: 'x' | 'y', offset: SharedValue<number>, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const node = (scroller.current as Scrollable)?.getScrollableNode?.();
    if (!node) return;
    let pulled = 0;
    let edge: 'start' | 'end' | undefined;
    let release: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      pulled = 0;
      edge = undefined;
      offset.set(withSpring(0, EDGE_SPRING));
    };
    const onWheel = (e: WheelEvent) => {
      // A row also reads the vertical wheel with Shift held (as browsers scroll it).
      const delta = axis === 'y' ? e.deltaY : Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
      if (!delta && !edge) return;
      const pos = axis === 'y' ? node.scrollTop : node.scrollLeft;
      const size = axis === 'y' ? node.clientHeight : node.clientWidth;
      const full = axis === 'y' ? node.scrollHeight : node.scrollWidth;
      if (!edge) {
        if (pos <= 0 && delta < 0) edge = 'start';
        else if (full > size && pos + size >= full - 1 && delta > 0) edge = 'end';
        else return;
      }
      // Further past the edge, or back towards the content.
      pulled = Math.max(0, pulled + (edge === 'start' ? -delta : delta));
      // A wheel tick moves far more than a finger: damp it so the stretch stays discreet (about 60 to 90 pt).
      offset.set((edge === 'start' ? 1 : -1) * rubberBand(pulled * WHEEL_DAMPING, Math.min(size, MAX_STRETCH_BASE)));
      if (release) clearTimeout(release);
      release = setTimeout(settle, 90);
    };
    node.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      node.removeEventListener('wheel', onWheel);
      if (release) clearTimeout(release);
    };
  }, [enabled, axis, offset, scroller]);
}

/**
 * A row or a carousel (horizontal ScrollView or FlatList) that stretches at its ends on the web: put the returned
 * style on a view around the list. Off on the iPhone (native bounce) and with « Réduire les animations ».
 */
export function useRowStretch(scroller: { current: unknown }) {
  const reduced = useReducedMotion();
  const offset = useSharedValue(0);
  useWheelStretch(scroller, 'x', offset, Platform.OS === 'web' && !reduced);
  return useAnimatedStyle(() => ({ transform: [{ translateX: offset.get() }] }));
}
