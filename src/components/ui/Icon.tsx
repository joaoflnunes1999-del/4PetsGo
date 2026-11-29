import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

import { colors } from '@/theme';

type FeatherName = ComponentProps<typeof Feather>['name'];
type MciName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type IconName = FeatherName | `mci:${MciName}`;

type Props = {
  name: IconName;
  size?: number;
  color?: keyof typeof colors | string;
  /** Set only when the icon carries meaning on its own (no visible text next to it). */
  accessibilityLabel?: string;
};

/** One icon entry point. Prefix with `mci:` for MaterialCommunityIcons (animals, paws), otherwise Feather. */
export function Icon({ name, size = 20, color = 'text', accessibilityLabel }: Props) {
  const tint = color in colors ? colors[color as keyof typeof colors] : color;
  // Icons are decorative by default: hidden from VoiceOver unless they carry a label.
  const a11y = accessibilityLabel
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel }
    : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
  if (name.startsWith('mci:')) {
    return <MaterialCommunityIcons name={name.slice(4) as MciName} size={size} color={tint} {...a11y} />;
  }
  return <Feather name={name as FeatherName} size={size} color={tint} {...a11y} />;
}
