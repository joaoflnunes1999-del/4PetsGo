import { View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { colors, radius, themedStyles } from '@/theme';

/**
 * The « Pro » logo (founder's request, 05/12/2026, replaces the green « Pro » pill everywhere): the gold seal in a
 * pale gold circle, followed by « Pro » in bold, like the side menu's Pro group. `compact`: the seal alone (in front
 * of each Pro tab, identical in style to the Owner Club crown).
 */
export function ProBadge({ testID, compact }: { testID?: string; compact?: boolean }) {
  if (compact) {
    return (
      <View testID={testID} accessibilityLabel="4PetsGo Plus" style={styles.compact}>
        <Icon name="check-decagram" size={14} color="accentStrong" />
      </View>
    );
  }
  return (
    <View testID={testID} accessibilityLabel="4PetsGo Plus" style={styles.row}>
      <View style={styles.compact}>
        <Icon name="check-decagram" size={14} color="accentStrong" />
      </View>
      {/* A brand name, never translated (founder's request of 31/12/2026: « Plus » in every language). */}
      <Text variant="bodyStrong" color="textMuted" raw>
        Plus
      </Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  compact: { width: 24, height: 24, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
}));
