import { StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

/**
 * What 4PetsGo Pro unlocks is drawn in dark green (founder's request, 03/12/2026, instead of a « Pro » seal on
 * each item): dark green rim and titles, explained once by `ProLegend`.
 */
export const proMark = StyleSheet.create({
  card: { borderWidth: 1.5, borderColor: colors.action },
});

/** Dark green titles of what Pro unlocks. */
export const PRO_TEXT = 'action' as const;

export function ProLegend({ testID }: { testID?: string }) {
  return (
    <View style={styles.legend} testID={testID}>
      <Icon name="info" size={16} color={PRO_TEXT} />
      <Text variant="callout" color={PRO_TEXT} style={styles.flex}>
        En vert foncé : ce que votre 4PetsGo Pro débloque.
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
    borderWidth: 1.5,
    borderColor: colors.action,
    backgroundColor: colors.brandSurface,
  },
  flex: { flex: 1 },
});
