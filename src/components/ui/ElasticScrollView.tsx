import { useEffect, useRef, type ComponentProps, type ComponentRef, type RefObject } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { PULL_HOLD, pullProgress, releasePull } from '@/features/motion/pull';
import { rubberBand } from '@/features/motion/rubber';
import { colors } from '@/theme';

const WHEEL_DAMPING = 0.3;
const MAX_STRETCH_BASE = 360;

type Props = ComponentProps<typeof ScrollView> & {
  scrollRef?: RefObject<ComponentRef<typeof ScrollView> | null>;
  /** Web: drag the list down from the top to refresh it (the iPhone uses the native `refreshControl`). */
  onPull?: () => Promise<void>;
};

/**
 * A vertical list that stretches a little at its ends and springs back (UX law 4, founder's plan of 02/12/2026).
 * iPhone: the native bounce. Web (mouse wheel, trackpad): the same rubber band, drawn by us. "Reduce motion": none.
 */
export function ElasticScrollView({ children, scrollRef, contentContainerStyle, onPull, ...rest }: Props) {
  const reduced = useReducedMotion();
  const own = useRef<ComponentRef<typeof ScrollView>>(null);
  const inner = scrollRef ?? own;
  const offset = useSharedValue(0);
  const elastic = Platform.OS === 'web' && !reduced;
  const pullable = Platform.OS === 'web' && !!onPull;
  // The spinner of a pull (web): its opacity follows the stretch, then stays while the refresh runs.
  const pull = useSharedValue(0);
  const onPullRef = useRef(onPull);
  useEffect(() => {
    onPullRef.current = onPull;
  });

  useEffect(() => {
    if (!pullable) return;
    const node = (inner.current as unknown as { getScrollableNode?: () => HTMLElement })?.getScrollableNode?.();
    if (!node) return;
    // Our own pull replaces the browser's bounce at the top of the list.
    node.style.overscrollBehaviorY = 'contain';
    let startY: number | undefined;
    let stretch = 0;
    let busy = false;
    const show = (v: number) => {
      pull.set(v);
      if (!reduced) offset.set(v);
    };
    const onStart = (e: TouchEvent) => {
      startY = node.scrollTop <= 0 && !busy && e.touches.length === 1 ? e.touches[0].clientY : undefined;
      stretch = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (startY === undefined) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0 || node.scrollTop > 0) {
        if (stretch) show(0);
        stretch = 0;
        return;
      }
      stretch = rubberBand(dy, Math.min(node.clientHeight, MAX_STRETCH_BASE));
      show(stretch);
    };
    const onEnd = async () => {
      if (startY === undefined) return;
      startY = undefined;
      if (releasePull(stretch, busy) === 'settle') {
        stretch = 0;
        pull.set(withTiming(0, { duration: 160 }));
        offset.set(withSpring(0, { damping: 18, stiffness: 180, mass: 0.8 }));
        return;
      }
      busy = true;
      stretch = 0;
      pull.set(PULL_HOLD);
      if (!reduced) offset.set(withSpring(PULL_HOLD, { damping: 18, stiffness: 180, mass: 0.8 }));
      try {
        await onPullRef.current?.();
      } finally {
        busy = false;
        pull.set(withTiming(0, { duration: 200 }));
        offset.set(withSpring(0, { damping: 18, stiffness: 180, mass: 0.8 }));
      }
    };
    node.addEventListener('touchstart', onStart, { passive: true });
    node.addEventListener('touchmove', onMove, { passive: true });
    node.addEventListener('touchend', onEnd);
    node.addEventListener('touchcancel', onEnd);
    return () => {
      node.removeEventListener('touchstart', onStart);
      node.removeEventListener('touchmove', onMove);
      node.removeEventListener('touchend', onEnd);
      node.removeEventListener('touchcancel', onEnd);
    };
  }, [pullable, reduced, offset, pull, inner]);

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
  const spinner = useAnimatedStyle(() => ({ opacity: pullProgress(pull.get()) }));

  const list = (
    <ScrollView
      ref={inner}
      // Web: the content's own layout (padding, gap…) moves onto the stretching layer, so it stays the same.
      contentContainerStyle={elastic || pullable ? styles.grow : contentContainerStyle}
      {...rest}>
      {elastic || pullable ? <Animated.View style={[styles.grow, contentContainerStyle, stretch]}>{children}</Animated.View> : children}
    </ScrollView>
  );
  if (!pullable) return list;
  return (
    <View style={styles.frame}>
      {list}
      <Animated.View pointerEvents="none" style={[styles.spinner, spinner]}>
        <ActivityIndicator color={colors.primary} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flexGrow: 1 },
  frame: { flex: 1 },
  spinner: { position: 'absolute', top: 14, left: 0, right: 0, alignItems: 'center' },
});
