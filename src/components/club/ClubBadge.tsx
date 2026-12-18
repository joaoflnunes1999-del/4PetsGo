import { View } from 'react-native';

import { Badge, Icon } from '@/components/ui';
import { colors, radius, themedStyles } from '@/theme';

/**
 * The gold « Club » seal with the crown (Owner Club, as the « Pro » seal is for Pet Sitters; one per screen).
 * `compact`: the crown alone in a gold circle, for the side menu where the labels are long (« Mes économies »).
 */
export function ClubBadge({ testID, compact }: { testID?: string; compact?: boolean }) {
  if (compact) {
    return (
      <View testID={testID} accessibilityLabel="Owner Club" style={styles.compact}>
        <Icon name="mci:crown" size={14} color="accentStrong" />
      </View>
    );
  }
  return (
    <View testID={testID} accessibilityLabel="Owner Club">
      <Badge label="Club" tone="accent" icon="mci:crown" />
    </View>
  );
}

const styles = themedStyles(() => ({
  compact: { width: 24, height: 24, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
}));
