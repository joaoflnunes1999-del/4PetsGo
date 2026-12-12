import { StyleSheet, View, type GestureResponderEvent, type ViewProps } from 'react-native';

import { colors, radius, shadow, spacing } from '@/theme';
import { ConcentricScope, shapeOf, useConcentricRadius } from './Concentric';
import { Tappable } from './Tappable';

type Props = ViewProps & { onPress?: (e: GestureResponderEvent) => void; padded?: boolean; tone?: 'surface' | 'muted' | 'primarySoft' | 'accentSoft' };

export function Card({ onPress, padded = true, tone = 'surface', style, children, ...rest }: Props) {
  const toneStyle = {
    surface: { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadow.card },
    muted: { backgroundColor: colors.surfaceMuted },
    primarySoft: { backgroundColor: colors.primarySoft },
    accentSoft: { backgroundColor: colors.accentSoft },
  }[tone];
  // Concentric corners: a Card inside a Sheet or another Card follows its corners; a padded Card gives its own
  // concentric radius to the buttons and fields inside (an unpadded one resets it: its children set their own padding).
  const ownRadius = useConcentricRadius(radius.lg);
  const content = [styles.base, { borderRadius: ownRadius }, toneStyle, padded ? styles.padded : null, style];
  const shape = shapeOf(content);
  const inner = (
    <ConcentricScope outer={padded ? shape.outer : undefined} gap={shape.gap}>
      {children}
    </ConcentricScope>
  );
  if (onPress) {
    return (
      <Tappable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [content, pressed ? styles.pressed : null]}
        {...rest}>
        {inner}
      </Tappable>
    );
  }
  return (
    <View style={content} {...rest}>
      {inner}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.lg },
  padded: { padding: spacing.lg },
  pressed: { opacity: 0.7 },
});
