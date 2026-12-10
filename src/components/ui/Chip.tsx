import { StyleSheet } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { Tappable } from './Tappable';

type Props = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  testID?: string;
  fill?: boolean;
};

export function Chip({ label, selected, onPress, icon, testID, fill }: Props) {
  const fg = selected ? 'selectedText' : 'text';
  return (
    <Tappable
      testID={testID}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        fill ? styles.fill : null,
        selected ? styles.selected : styles.idle,
        pressed ? styles.pressed : null,
      ]}>
      {icon ? <Icon name={icon} size={15} color={fg} /> : null}
      <Text variant="callout" color={fg}>
        {label}
      </Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  idle: { backgroundColor: colors.surfaceMuted, borderColor: colors.surfaceMuted },
  selected: { backgroundColor: colors.selected, borderColor: colors.selectedBorder },
  /** Equal share of a row (several choices kept on one line). */
  fill: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.xs },
  pressed: { opacity: 0.8 },
});
