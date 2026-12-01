import {
  Pressable,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { tr, useLanguage } from '@/i18n';
import { layout, motion } from '@/theme';

type Props = PressableProps & { style?: StyleProp<ViewStyle> | ((state: PressableStateCallbackType) => StyleProp<ViewStyle>) };

/**
 * Pressable with the app's default touch feedback (UI/UX Pro Max › Touch & Interaction):
 * - a visible pressed state (opacity) on every tappable element, unless the caller styles `pressed` itself;
 * - a minimum hit area of 44 pt via `hitSlop` for small targets.
 * Use it instead of react-native's Pressable everywhere in the app.
 */
export function Tappable({ style, hitSlop = layout.hitSlop, accessibilityLabel, ...rest }: Props) {
  const lang = useLanguage();
  return (
    <Pressable
      hitSlop={hitSlop}
      accessibilityLabel={accessibilityLabel ? tr(accessibilityLabel, lang) : undefined}
      style={(state) =>
        typeof style === 'function'
          ? style(state)
          : // Web (mouse): a light hover state as well; touch screens never report hover.
            [style, state.pressed ? { opacity: motion.pressedOpacity } : (state as { hovered?: boolean }).hovered ? { opacity: motion.hoverOpacity } : null]
      }
      {...rest}
    />
  );
}
