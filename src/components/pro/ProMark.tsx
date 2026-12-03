import { StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

/**
 * What 4PetsGo Pro unlocks is painted a little darker green than the app ground, with dark green titles (founder's
 * requests, 03/12/2026: no « Pro » seal on each item, no outline), explained once by `ProLegend`.
 */
export const proMark = StyleSheet.create({
  card: { backgroundColor: colors.proSurface, borderColor: colors.proSurface },
});

/** Dark green titles of what Pro unlocks. */
export const PRO_TEXT = 'action' as const;

export function ProLegend({ testID }: { testID?: string }) {
  return (
    <View style={styles.legend} testID={testID}>
      <Icon name="info" size={16} color={PRO_TEXT} />
      <Text variant="callout" color={PRO_TEXT} style={styles.flex}>
        Sur fond vert : ce que votre 4PetsGo Pro débloque.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.proSurface,
  },
  flex: { flex: 1 },
});
