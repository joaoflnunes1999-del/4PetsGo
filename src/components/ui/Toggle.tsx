import { Switch } from 'react-native';

import { colors } from '@/theme';

type Props = { value: boolean; onValueChange?: (value: boolean) => void; color?: string; thumbColor?: string; accessibilityLabel?: string };

/** The app's on/off switch (the system one). Toggle.web.tsx draws it with Liquid Glass UI on the web beta. */
export function Toggle({ value, onValueChange, color = colors.primary, thumbColor, accessibilityLabel }: Props) {
  return <Switch value={value} onValueChange={onValueChange} thumbColor={thumbColor} trackColor={{ true: color, false: colors.border }} accessibilityLabel={accessibilityLabel} />;
}
