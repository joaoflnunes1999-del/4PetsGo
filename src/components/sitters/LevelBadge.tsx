import { View } from 'react-native';

import { LevelIcon } from '@/components/levels/LevelIcon';
import { PawCoin } from '@/components/levels/PawCoin';
import { Text } from '@/components/ui';
import { levelFor } from '@/features/levels/levels';
import { colors, radius, spacing, themedStyles } from '@/theme';

/** Numbered level paw + level name ("Expert", charcoal) + Paw Points coin (never "XP"). */
export function LevelBadge({ pawPoints, compact }: { pawPoints: number; compact?: boolean }) {
  const level = levelFor(pawPoints);
  return (
    <View style={styles.badge} accessibilityLabel={`Niveau ${level.name}, ${pawPoints} Paw Points`}>
      <View style={styles.bubble}>
        <LevelIcon level={level.id} size={14} />
      </View>
      <Text variant="badge" color="text">
        {level.name}
      </Text>
      {!compact ? (
        <>
          <View style={styles.dot} />
          <PawCoin size={20} />
          <Text variant="badgeValue" color="text">
            {pawPoints.toLocaleString('fr-FR')}
          </Text>
        </>
      ) : null}
    </View>
  );
}

const styles = themedStyles(() => ({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
    // A capsule like the other pills next to it (« Particulier », « Top Pet Sitter »).
    paddingLeft: spacing.xxs + 2,
    paddingRight: spacing.sm + 2,
    paddingVertical: spacing.xxs,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  // The level paw sits in a round bubble the size of the coin, so both read the same, by day and at night.
  bubble: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.levelBubble,
    borderWidth: 1.5,
    borderColor: colors.levelBubbleRim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.text, opacity: 0.35 },
}));
