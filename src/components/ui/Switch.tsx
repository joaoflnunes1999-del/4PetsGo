import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { SWITCH_SPRING, SWITCH_SQUASH, SWITCH_STRETCH, SWITCH_TRAVEL } from '@/features/motion/switch';
import { colors, shadow, themedStyles } from '@/theme';

type Props = {
  value: boolean;
  /** Without it the switch only shows its state: the row around it flips the value (one toggle per tap). */
  onValueChange?: (v: boolean) => void;
  accessibilityLabel?: string;
  testID?: string;
};

/**
 * The app's one switch (founder's request of 30/12/2026, mock-up approved): a rubber thumb that stretches while it
 * crosses, squashes on arrival and settles back on a light spring. Dark (`primary`) track when on, light grey when
 * off, white thumb, no icon. A real switch for VoiceOver, with a 44 pt touch target. « Réduire les animations »: the
 * thumb simply moves.
 */
export function Switch({ value, onValueChange, accessibilityLabel, testID }: Props) {
  const reduced = useReducedMotion();
  const x = useSharedValue(value ? SWITCH_TRAVEL : 0);
  const sx = useSharedValue(1);
  const sy = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const to = value ? SWITCH_TRAVEL : 0;
    if (reduced) {
      x.set(withTiming(to, { duration: 120 }));
      return;
    }
    x.set(withSpring(to, SWITCH_SPRING));
    sx.set(withSequence(withTiming(SWITCH_STRETCH.x, { duration: 150 }), withTiming(SWITCH_SQUASH.x, { duration: 110 }), withSpring(1, SWITCH_SPRING)));
    sy.set(withSequence(withTiming(SWITCH_STRETCH.y, { duration: 150 }), withTiming(SWITCH_SQUASH.y, { duration: 110 }), withSpring(1, SWITCH_SPRING)));
  }, [value, reduced, x, sx, sy]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { scaleX: sx.get() }, { scaleY: sy.get() }] }));
  const track = (
    <View style={[styles.track, value ? styles.on : styles.off]}>
      <Animated.View style={[styles.thumb, thumb]} />
    </View>
  );
  if (!onValueChange) {
    return (
      <View style={styles.target} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID={testID}>
        {track}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      aria-checked={value}
      accessibilityLabel={accessibilityLabel}
      onPress={() => onValueChange(!value)}
      style={styles.target}
      testID={testID}>
      {track}
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  target: { minWidth: 56, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  track: { width: 52, height: 32, borderRadius: 16, padding: 3 },
  on: { backgroundColor: colors.primary },
  off: { backgroundColor: colors.switchTrackOff },
  thumb: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.switchThumb,
    ...shadow.card,
    shadowOpacity: 0.22,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
  },
}));
