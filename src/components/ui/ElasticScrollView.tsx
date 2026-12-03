import { useEffect, useRef, type ComponentProps, type ComponentRef, type RefObject } from 'react';
import { Platform, ScrollView, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { rubberBand } from '@/features/motion/rubber';

const WHEEL_DAMPING = 0.3;
const MAX_STRETCH_BASE = 360;

type Props = ComponentProps<typeof ScrollView> & { scrollRef?: RefObject<ComponentRef<typeof ScrollView> | null> };

/**
 * A vertical list that stretches a little at its ends and springs back (UX law 4, founder's plan of 02/12/2026).
 * iPhone: the native bounce. Web (mouse wheel, trackpad): the same rubber band, drawn by us. "Reduce motion": none.
 */
export function ElasticScrollView({ children, scrollRef, contentContainerStyle, ...rest }: Props) {
  const reduced = useReducedMotion();
  const own = useRef<ComponentRef<typeof ScrollView>>(null);
  const inner = scrollRef ?? own;
  const offset = useSharedValue(0);
  const elastic = Platform.OS === 'web' && !reduced;

  useEffect(() => {
    if (!elastic) return;
    const node = (inner.current as unknown as { getScrollableNode?: () => HTMLElement })?.getScrollableNode?.();
    if (!node) return;
    let pulled = 0;
    let edge: 'top' | 'bottom' | undefined;
    let release: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      pulled = 0;
      edge = undefined;
      offset.set(withSpring(0, { damping: 18, stiffness: 180, mass: 0.8 }));
    };
    const onWheel = (e: WheelEvent) => {
      if (!edge) {
        const scrollable = node.scrollHeight > node.clientHeight;
        if (node.scrollTop <= 0 && e.deltaY < 0) edge = 'top';
        else if (scrollable && node.scrollTop + node.clientHeight >= node.scrollHeight - 1 && e.deltaY > 0) edge = 'bottom';
        else return;
      }
      // Further past the edge, or back towards the content.
      pulled = Math.max(0, pulled + (edge === 'top' ? -e.deltaY : e.deltaY));
      // A wheel tick moves far more than a finger: damp it so the stretch stays discreet (about 60 to 90 pt).
      offset.set((edge === 'top' ? 1 : -1) * rubberBand(pulled * WHEEL_DAMPING, Math.min(node.clientHeight, MAX_STRETCH_BASE)));
      if (release) clearTimeout(release);
      release = setTimeout(settle, 90);
    };
    node.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      node.removeEventListener('wheel', onWheel);
      if (release) clearTimeout(release);
    };
  }, [elastic, offset, inner]);

  const stretch = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }));

  return (
    <ScrollView
      ref={inner}
      // Web: the content's own layout (padding, gap…) moves onto the stretching layer, so it stays the same.
      contentContainerStyle={elastic ? styles.grow : contentContainerStyle}
      {...rest}>
      {elastic ? <Animated.View style={[styles.grow, contentContainerStyle, stretch]}>{children}</Animated.View> : children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ grow: { flexGrow: 1 } });
