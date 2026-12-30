import { useEffect, useId, useRef } from 'react';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';

import { EMPTY_MS, FILL_MS, HEART_PATH, wavePath } from '@/features/motion/heartFill';
import { colors } from '@/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Props = { liked: boolean; size?: number; outline?: 'text' | 'textInverse' };

/**
 * The « J'aime » heart (founder's request of 30/12/2026, mock-up approved; replaces the heart icon that swapped):
 * a thin outline that fills like a glass of water: solid red rises from the tip in under a second, with two waves
 * in an SVG clip path (the second paler and a little ahead) that calm down at the top; the heart ends fully red,
 * with no gradient, and beats once. Unliking empties it twice as fast. The waves move with the level itself: no
 * loop runs once the heart is still. « Réduire les animations »: filled or emptied at once.
 */
export function LikeHeart({ liked, size = 26, outline = 'text' }: Props) {
  const reduced = useReducedMotion();
  const clip = `heart-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const level = useSharedValue(liked ? 1 : 0);
  const beat = useSharedValue(1);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduced) {
      level.set(liked ? 1 : 0);
      return;
    }
    if (liked) {
      level.set(
        withTiming(1, { duration: FILL_MS * (1 - level.get()), easing: Easing.out(Easing.quad) }, (done) => {
          if (done) beat.set(withSequence(withTiming(1.18, { duration: 130 }), withSpring(1, { damping: 9, stiffness: 320, mass: 0.6 })));
        }),
      );
    } else {
      level.set(withTiming(0, { duration: EMPTY_MS * level.get(), easing: Easing.in(Easing.quad) }));
    }
  }, [liked, reduced, level, beat]);

  const front = useAnimatedProps(() => ({ d: wavePath(level.get(), 0, level.get() * 14) }));
  const back = useAnimatedProps(() => ({ d: wavePath(level.get(), 0.07, level.get() * 14 + 2.1) }));
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: beat.get() }] }));
  const red = colors.danger;

  return (
    <Animated.View style={[{ width: size, height: size }, pulse]} pointerEvents="none">
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Defs>
          <ClipPath id={clip}>
            <Path d={HEART_PATH} />
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${clip})`}>
          <AnimatedPath animatedProps={back} fill={red} opacity={0.45} />
          <AnimatedPath animatedProps={front} fill={red} />
        </G>
        <Path d={HEART_PATH} fill="none" stroke={liked ? red : colors[outline]} strokeWidth={1.5} strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}
