import { View } from 'react-native';

import { Switch } from '@/components/liquid-glass/controls/Switch';
import { colors, themeMode } from '@/theme';

type Props = { value: boolean; onValueChange?: (value: boolean) => void; color?: string; thumbColor?: string; accessibilityLabel?: string };

/** Web beta (23/12/2026): the on/off switch of Liquid Glass UI (WebGL2 knob that swells under the finger), same props as Toggle.tsx. */
export function Toggle({ value, onValueChange, color = colors.primary, accessibilityLabel }: Props) {
  // Without onValueChange the row around it flips the value: the switch only shows it.
  return (
    <View accessibilityLabel={accessibilityLabel} pointerEvents={onValueChange ? 'auto' : 'none'}>
      <Switch label="" checked={value} onChange={onValueChange} color={color} size="md" theme={themeMode()} />
    </View>
  );
}
