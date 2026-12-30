import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { colors } from '@/theme';

import { ICON_SVGS } from './icons.generated';

/** The app's icon names: Solar Linear, our dog and cat, three brand marks (`scripts/build-icons.mjs`). */
export type IconName = keyof typeof ICON_SVGS;

type Props = {
  name: IconName;
  size?: number;
  color?: keyof typeof colors | string;
  /** Set only when the icon carries meaning on its own (no visible text next to it). */
  accessibilityLabel?: string;
};

/** One icon entry point: the SVG is drawn in `currentColor`, tinted here. */
export function Icon({ name, size = 20, color = 'text', accessibilityLabel }: Props) {
  const tint = color in colors ? colors[color as keyof typeof colors] : color;
  // Icons are decorative by default: hidden from VoiceOver unless they carry a label.
  const a11y = accessibilityLabel
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel }
    : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true };
  // In a View: on the web a bare <svg> is not positioned, so a glass layer (absolute) would paint over it.
  return (
    <View style={{ width: size, height: size }} {...a11y}>
      <SvgXml xml={ICON_SVGS[name]} width={size} height={size} color={tint} />
    </View>
  );
}
