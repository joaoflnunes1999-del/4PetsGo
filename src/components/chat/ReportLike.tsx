import { View } from 'react-native';

import { Icon, Tappable, Text } from '@/components/ui';
import { QUALITY_POINTS } from '@/features/levels/levels';
import { useT } from '@/i18n';
import { spacing, themedStyles } from '@/theme';

/**
 * Under a report the Pet Sitter sent (B9, approved mock-up of 31/12/2026): the Owner can like it, which gives the
 * Pet Sitter +2 Paw Points once; the Pet Sitter sees that it was liked.
 */
export function ReportLike({ likedAt, viewer, onLike, testID }: { likedAt?: string; viewer: 'owner' | 'sitter'; onLike?: () => void; testID: string }) {
  const t = useT();
  if (viewer === 'sitter') {
    return likedAt ? (
      <View style={styles.row} testID={`${testID}-liked`}>
        <Icon name="heart" size={16} color="danger" />
        <Text variant="caption" color="textMuted">
          {t('Le propriétaire a aimé ce bilan · +{0} Paw Points').replace('{0}', String(QUALITY_POINTS.reportLiked))}
        </Text>
      </View>
    ) : null;
  }
  if (likedAt) {
    return (
      <View style={styles.row} testID={`${testID}-liked`}>
        <Icon name="heart" size={16} color="danger" />
        <Text variant="caption" color="textMuted">
          Vous avez aimé ce bilan
        </Text>
      </View>
    );
  }
  return (
    <Tappable accessibilityRole="button" accessibilityLabel="J'aime ce bilan" onPress={onLike} style={styles.row} testID={testID}>
      <Icon name="heart" size={16} color="primary" />
      <Text variant="callout" color="primary">
        J&apos;aime ce bilan
      </Text>
    </Tappable>
  );
}

const styles = themedStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xs, alignSelf: 'flex-start' },
}));
