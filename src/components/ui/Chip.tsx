

import { colors, glass, radius, spacing, themedStyles } from '@/theme';

import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { Tappable } from './Tappable';

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  testID?: string;
};

export function Chip({ label, selected, onPress, icon, testID }: Props) {
  const fg = selected ? 'selectedText' : 'text';
  return (
    <Tappable
      testID={testID}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      glass={!!onPress}
      style={({ pressed }) => [
        styles.base,
        selected ? styles.selected : styles.idle,
        pressed ? styles.pressed : null,
      ]}>
      {selected ? null : <Glass radius={radius.pill} fill={glass.quiet} interactive={!!onPress} />}
      {icon ? <Icon name={icon} size={15} color={fg} /> : null}
      <Text variant="callout" color={fg}>
        {label}
      </Text>
    </Tappable>
  );
}

const styles = themedStyles(() => ({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.pill,
    borderWidth: 1,
    boxShadow: glass.rim,
  },
  idle: { borderColor: 'transparent' },
  selected: { backgroundColor: colors.selected, borderColor: colors.selectedBorder },
  pressed: { opacity: 0.8 },
}));
