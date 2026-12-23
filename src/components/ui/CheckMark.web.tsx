import { View } from 'react-native';

import { Checkbox } from '@/components/liquid-glass/controls/Checkbox';
import { colors, themeMode } from '@/theme';

type Props = { checked: boolean; shape?: 'rounded' | 'circle' };

/** Web beta (23/12/2026): the glass checkbox of Liquid Glass UI; the row around it (a Tappable) still does the toggling. */
export function CheckMark({ checked, shape = 'rounded' }: Props) {
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" aria-hidden>
      <Checkbox label="" checked={checked} color={colors.primary} shape={shape} size="sm" theme={themeMode()} />
    </View>
  );
}
