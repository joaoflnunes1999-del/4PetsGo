import { Image } from 'expo-image';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Icon, Text } from '@/components/ui';
import { colors, radius, shadow, spacing, themedStyles } from '@/theme';

import { step } from './timeline';
import { CENTRE_MAX, CENTRE_SHARE, HEADROOM, ROW_HEIGHT } from '@/features/layout/welcomeFit';

/** Happy pets peeking over the entry screen's arc (founder's request, 01/12/2026). Unsplash photos, see CREDITS.md. */
/** Left, centre (larger, with the "Coucou !" bubble) and right photos. */
export type HappyTrio = readonly [number, number, number];

const WELCOME_TRIO: HappyTrio = [
  require('@/assets/images/welcome/beagle.jpg'),
  require('@/assets/images/welcome/cat.jpg'),
  require('@/assets/images/welcome/aussie.jpg'),
];

const SLOTS = [
  { key: 'left', size: 0.3, x: 0.18, lift: 0.16, from: 0.1, phase: 0 },
  { key: 'centre', size: 0.36, x: 0.5, lift: 0.3, from: 0, phase: 2.1 },
  { key: 'right', size: 0.3, x: 0.82, lift: 0.16, from: 0.2, phase: 4.2 },
] as const;

function Pet({ pet, source, width, enter, idle }: { pet: (typeof SLOTS)[number]; source: number; width: number; enter: SharedValue<number>; idle: SharedValue<number> }) {
  const size = Math.min(width * pet.size, 136);
  const style = useAnimatedStyle(() => {
    // Pops up from behind the arc with a small overshoot, then breathes gently.
    const p = step(enter.value, pet.from, pet.from + 0.45);
    const bob = Math.sin(idle.value * Math.PI * 2 + pet.phase) * 3;
    return {
      opacity: interpolate(p, [0, 0.25], [0, 1], 'clamp'),
      transform: [{ translateY: interpolate(p, [0, 0.7, 1], [size * 0.9, -6, 0]) + bob }, { rotate: `${Math.sin(idle.value * Math.PI * 2 + pet.phase) * 2}deg` }],
    };
  });
  return (
    <Animated.View style={[styles.pet, { width: size, height: size, borderRadius: size / 2, left: width * pet.x - size / 2, bottom: size * pet.lift }, style]}>
      <Image source={source} style={{ width: '100%', height: '100%', borderRadius: size / 2 }} contentFit="cover" />
    </Animated.View>
  );
}

function Heart({ idle, x, from, bottom, rise }: { idle: SharedValue<number>; x: number; from: number; bottom: number; rise: number }) {
  const style = useAnimatedStyle(() => {
    const p = step(idle.value, from, from + 0.35);
    return {
      opacity: interpolate(p, [0, 0.2, 0.7, 1], [0, 1, 1, 0]),
      transform: [{ translateY: -rise * p }, { translateX: Math.sin(p * Math.PI * 2) * 6 }, { scale: interpolate(p, [0, 0.3, 1], [0.5, 1.1, 0.9]) }],
    };
  });
  return (
    <Animated.View style={[styles.heart, { left: x, bottom }, style]}>
      <Icon name="mci:heart" size={18} color={colors.favorite} />
    </Animated.View>
  );
}

export function HappyPets({ width, enter, photos = WELCOME_TRIO, headroom = HEADROOM }: { width: number; enter: SharedValue<number>; photos?: HappyTrio; headroom?: number }) {
  const idle = useSharedValue(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!reduced) idle.value = withDelay(900, withRepeat(withTiming(1, { duration: 4200, easing: Easing.linear }), -1, false));
  }, [idle, reduced]);
  const bubble = useAnimatedStyle(() => {
    const p = step(enter.value, 0.55, 0.85);
    return { opacity: p, transform: [{ scale: interpolate(p, [0, 0.7, 1], [0.5, 1.08, 1]) }, { translateY: Math.sin(idle.value * Math.PI * 4) * 2 }] };
  });
  const catSize = Math.min(width * CENTRE_SHARE, CENTRE_MAX);
  return (
    // Headroom above the row for the rising hearts: the layout reserves it (features/layout/welcomeFit).
    <View style={[styles.wrap, { width, height: catSize * ROW_HEIGHT + headroom }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {SLOTS.map((p, i) => (
        <Pet key={p.key} pet={p} source={photos[i]} width={width} enter={enter} idle={idle} />
      ))}
      <Animated.View style={[styles.bubble, { left: width * 0.5 + catSize * 0.36, bottom: catSize * 1.12 }, bubble]}>
        <Text variant="badge" numberOfLines={1}>
          Coucou !
        </Text>
      </Animated.View>
      <Heart idle={idle} x={width * 0.2} from={0.1} bottom={catSize * 0.9} rise={headroom * 0.75} />
      <Heart idle={idle} x={width * 0.78} from={0.45} bottom={catSize * 0.9} rise={headroom * 0.75} />
      <Heart idle={idle} x={width * 0.46} from={0.7} bottom={catSize * 1.25} rise={headroom * 0.75} />
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { alignSelf: 'center' },
  pet: { position: 'absolute', borderWidth: 4, borderColor: colors.surface, backgroundColor: colors.surface, ...shadow.floating },
  bubble: {
    position: 'absolute',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.lg,
    borderBottomLeftRadius: radius.xs,
    backgroundColor: colors.surface,
    // Never wraps on narrow phones (the bubble sizes to its text, not to the space left of it).
    flexShrink: 0,
    minWidth: 92,
    alignItems: 'center',
    ...shadow.floating,
  },
  heart: { position: 'absolute' },
}));
