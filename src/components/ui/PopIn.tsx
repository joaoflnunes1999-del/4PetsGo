import { useEffect } from 'react';
import type { ViewProps } from 'react-native';
import Animated, { type AnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { APPEAR_FADE_MS, APPEAR_FROM_SCALE, APPEAR_SPRING } from '@/features/motion/appear';

/**
 * A view that appears (motion rule 1): from scale 0.96 and transparent to its place with a short spring, never from 0.
 * Banners, alerts and popovers use it. "Reduce motion": a short fade only.
 */
export function PopIn({ style, ...rest }: AnimatedProps<ViewProps>) {
  const reduced = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(reduced ? withTiming(1, { duration: APPEAR_FADE_MS }) : withSpring(1, APPEAR_SPRING));
  }, [v, reduced]);
  const appear = useAnimatedStyle(() => {
    const p = v.get();
    return reduced
      ? { opacity: p }
      : { opacity: Math.min(1, p * 1.5), transform: [{ scale: APPEAR_FROM_SCALE + (1 - APPEAR_FROM_SCALE) * p }] };
  });
  return <Animated.View style={[style, appear]} {...rest} />;
}
