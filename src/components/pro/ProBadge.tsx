import { StyleSheet, View } from 'react-native';

import { Badge, Icon } from '@/components/ui';
import { colors, radius } from '@/theme';

/**
 * The green « Pro » seal (one per screen: on the group of what 4PetsGo Pro unlocks, founder's request 03/12/2026).
 * `compact`: the seal alone in a pale gold circle, in front of the side menu's Pro tabs (founder's request,
 * 04/12/2026: identical in style to the Owner Club crown).
 */
export function ProBadge({ testID, compact }: { testID?: string; compact?: boolean }) {
  if (compact) {
    return (
      <View testID={testID} accessibilityLabel="4PetsGo Pro" style={styles.compact}>
        <Icon name="mci:check-decagram" size={14} color="accentStrong" />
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
  compact: { width: 24, height: 24, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
});
