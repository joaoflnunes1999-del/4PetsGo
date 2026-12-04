import { StyleSheet, View } from 'react-native';

import { Badge, Icon } from '@/components/ui';
import { colors, radius } from '@/theme';

/**
 * The green « Pro » seal (one per screen: on the group of what 4PetsGo Pro unlocks, founder's request 03/12/2026).
 * `compact`: the gold seal alone in a forest circle, in front of the side menu's Pro tabs (founder's request,
 * 04/12/2026, the same as the Owner Club crown).
 */
export function ProBadge({ testID, compact }: { testID?: string; compact?: boolean }) {
  if (compact) {
    return (
      <View testID={testID} accessibilityLabel="4PetsGo Pro" style={styles.compact}>
        <Icon name="mci:check-decagram" size={14} color="accent" />
      </View>
    );
  }
  return (
    <View testID={testID} accessibilityLabel="4PetsGo Pro">
      <Badge label="Pro" tone="pro" />
    </View>
  );
}

const styles = StyleSheet.create({
  compact: { width: 24, height: 24, borderRadius: radius.pill, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },
});
