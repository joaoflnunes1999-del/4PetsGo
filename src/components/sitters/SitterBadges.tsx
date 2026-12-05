import { StyleSheet, View } from 'react-native';

import { Badge } from '@/components/ui';
import { ProBadge } from '@/components/pro/ProBadge';
import type { SitterProfile } from '@/domain/types';
import { levelFor } from '@/features/levels/levels';
import { isProActive } from '@/features/pro/pro';
import { spacing } from '@/theme';

/**
 * Earned and paid signs, kept apart (founder's decision of 03/12/2026): « Top Pet Sitter » is earned (Master
 * level), « Pro » is the subscription, « En avant » marks the limited Pro places at the top of a search list.
 */
export function SitterBadges({ sitter, featured }: { sitter: Pick<SitterProfile, 'id' | 'pawPoints' | 'proUntil'>; featured?: boolean }) {
  const pro = isProActive(sitter.proUntil);
  const top = levelFor(sitter.pawPoints).id === 'master';
  if (!pro && !top && !featured) return null;
  return (
    <View style={styles.row}>
      {featured ? <Badge label="En avant" tone="accent" icon="trending-up" /> : null}
      {pro ? (
        <View testID={`pro-badge-${sitter.id}`}>
          <ProBadge />
        </View>
      ) : null}
      {top ? <Badge label="Top Pet Sitter" tone="accent" icon="award" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' },
});
