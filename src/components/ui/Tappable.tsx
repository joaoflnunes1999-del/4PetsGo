import { useState } from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { PRESS_IN, PRESS_OUT, pressScale } from '@/features/motion/press';
import { tr, useLanguage } from '@/i18n';
import { haptic, type HapticKind } from '@/lib/haptics';
import { layout, motion } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type State = PressableStateCallbackType & { hovered?: boolean };
type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle> | ((state: State) => StyleProp<ViewStyle>);
  /** A short vibration on the iPhone when pressed (key actions: send, accept, pay, like). */
  haptic?: HapticKind;
  /** Turn the spring off (elements that move by themselves, e.g. a map pin). */
  noSpring?: boolean;
};

/**
 * Every tappable element of the app (use it instead of react-native's Pressable):
 * - UX law 1 (founder's plan of 02/12/2026): it reacts at once — it shrinks a little on press and comes back with a
 *   small spring (the same visual travel whatever its size, `pressScale`), plus a slight dimming; on the iPhone an
 *   optional haptic tick. With "Reduce motion", only the dimming;
 * - a minimum hit area of 44 pt via `hitSlop` (Fitts);
 * - on the web, a light hover state.
 * A style given as a function still receives `pressed` / `hovered` and styles them itself.
 */
export function Tappable({
  style,
  hitSlop = layout.hitSlop,
  accessibilityLabel,
  haptic: hapticKind,
  noSpring,
  onPressIn,
  onPressOut,
  onHoverIn,
  onHoverOut,
  onLayout,
  onPress,
  disabled,
  ...rest
}: Props) {
  const lang = useLanguage();
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const scale = useSharedValue(1);
  const target = useSharedValue(0.96);
  const spring = !noSpring && !reduced && !disabled;

  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const state: State = { pressed, hovered };
  const own =
    typeof style === 'function'
      ? style(state)
      : [style, pressed ? { opacity: motion.pressedOpacity } : hovered ? { opacity: motion.hoverOpacity } : null];

  return (
    <AnimatedPressable
      hitSlop={hitSlop}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel ? tr(accessibilityLabel, lang) : undefined}
      onLayout={(e: LayoutChangeEvent) => {
        target.set(pressScale(e.nativeEvent.layout.width));
        onLayout?.(e);
      }}
      onPressIn={(e: GestureResponderEvent) => {
        setPressed(true);
        if (spring) scale.set(withSpring(target.get(), PRESS_IN));
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        setPressed(false);
        if (spring) scale.set(withSpring(1, PRESS_OUT));
        onPressOut?.(e);
      }}
      onHoverIn={(e) => {
        setHovered(true);
        onHoverIn?.(e);
      }}
      onHoverOut={(e) => {
        setHovered(false);
        onHoverOut?.(e);
      }}
      onPress={
        onPress
          ? (e: GestureResponderEvent) => {
              if (hapticKind) haptic(hapticKind);
              onPress(e);
            }
          : undefined
      }
      style={[own, spring ? animated : null]}
      {...rest}
    />
  );
}
