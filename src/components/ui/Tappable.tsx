import {
  Pressable,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { layout, motion } from '@/theme';

type Props = PressableProps & { style?: StyleProp<ViewStyle> | ((state: PressableStateCallbackType) => StyleProp<ViewStyle>) };

/**
 * Pressable with the app's default touch feedback (UI/UX Pro Max › Touch & Interaction):
 * - a visible pressed state (opacity) on every tappable element, unless the caller styles `pressed` itself;
 * - a minimum hit area of 44 pt via `hitSlop` for small targets.
 * Use it instead of react-native's Pressable everywhere in the app.
 */
export function Tappable({ style, hitSlop = layout.hitSlop, ...rest }: Props) {
  return (
    <Pressable
      hitSlop={hitSlop}
      style={(state) =>
        typeof style === 'function' ? style(state) : [style, state.pressed ? { opacity: motion.pressedOpacity } : null]
      }
      {...rest}
    />
  );
}
