import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon, type IconName } from './Icon';

type Props = { name: IconName; size?: number; color?: string; accessibilityLabel?: string };

const DURATION = 260;
const BLUR = 6;

/**
 * An icon that changes state with a fade, a slight grow and, on the web, a blur that clears (UX law 3, founder's plan
 * of 02/12/2026): heart of a favourite or a like, password eye, active tab. The previous icon fades out under the new
 * one. iOS has no blur filter on a view: there, fade and grow only. "Reduce motion": an instant swap.
 */
export function AnimatedIcon({ name, size = 20, color = 'text', accessibilityLabel }: Props) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState<{ current: IconName; previous?: IconName; color: string; previousColor?: string }>({ current: name, color });
  const p = useSharedValue(1);

  useEffect(() => {
    if (name === shown.current && color === shown.color) return;
    const t = setTimeout(() => setShown({ current: name, previous: shown.current, color, previousColor: shown.color }), 0);
    if (!reduced) {
      p.set(0);
      p.set(withTiming(1, { duration: DURATION, easing: Easing.out(Easing.cubic) }));
    }
    return () => clearTimeout(t);
  }, [name, color, shown, reduced, p]);

  const incoming = useAnimatedStyle(() => {
    const v = p.value;
    return {
      opacity: v,
      transform: [{ scale: 0.7 + 0.3 * v }],
      ...(Platform.OS === 'web' ? { filter: `blur(${(1 - v) * BLUR}px)` } : null),
    } as never;
  });
  const outgoing = useAnimatedStyle(() => {
    const v = p.value;
    return {
      opacity: 1 - v,
      transform: [{ scale: 1 + 0.15 * v }],
      ...(Platform.OS === 'web' ? { filter: `blur(${v * BLUR}px)` } : null),
    } as never;
  });

  return (
    <View style={{ width: size, height: size }} accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel}>
      {shown.previous && !reduced ? (
        <Animated.View style={[StyleSheet.absoluteFill, outgoing]} pointerEvents="none">
          <Icon name={shown.previous} size={size} color={shown.previousColor} />
        </Animated.View>
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, reduced ? null : incoming]}>
        <Icon name={shown.current} size={size} color={shown.color} />
      </Animated.View>
    </View>
  );
}
