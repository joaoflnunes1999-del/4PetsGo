import { useState } from 'react';
import { View } from 'react-native';

import { LevelIcon } from '@/components/levels/LevelIcon';
import { LevelsInfoSheet } from '@/components/levels/LevelsInfoSheet';
import { LevelBadge } from '@/components/sitters/LevelBadge';
import { Card, Icon, Tappable, Text } from '@/components/ui';
import { LEVELS, levelProgress } from '@/features/levels/levels';
import { colors, spacing, themedStyles } from '@/theme';

/**
 * The Pet Sitter's level: badge, Paw Points to the next level, the five paws and their advantages. In the profile
 * editor (pencil of the Profile) since 08/12/2026, founder's request (it was in the Profile's card before).
 */
export function SitterLevelCard({ pawPoints }: { pawPoints: number }) {
  const [info, setInfo] = useState(false);
  const { level, next, progress, remaining } = levelProgress(pawPoints);
  return (
    <Card style={styles.card} testID="sitter-level">
      <LevelBadge pawPoints={pawPoints} />
      <Text variant="body">
        Niveau {level.rank} · {level.name}
      </Text>
      {next ? (
        <>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.max(4, progress * 100)}%` }]} />
          </View>
          <Text variant="caption" color="textMuted">
            Encore {remaining} Paw Points pour atteindre {next.name}.
          </Text>
        </>
      ) : null}
      <View style={styles.levels}>
        {LEVELS.map((l) => (
          <View key={l.id} style={[styles.levelItem, l.id === level.id ? null : styles.levelOther]} testID={`level-${l.id}`}>
            <LevelIcon level={l.id} size={40} />
            <Text variant="caption">{l.name}</Text>
          </View>
        ))}
      </View>
      <Tappable accessibilityRole="button" accessibilityLabel="Avantages de chaque niveau" onPress={() => setInfo(true)} style={styles.infoButton} testID="levels-info">
        <Icon name="info" size={18} color="primary" />
        <Text variant="callout" color="primary">
          Avantages de chaque niveau
        </Text>
      </Tappable>
      <LevelsInfoSheet visible={info} onClose={() => setInfo(false)} current={level.id} pawPoints={pawPoints} />
    </Card>
  );
}

const styles = themedStyles(() => ({
  card: { gap: spacing.md },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.accent },
  levels: { flexDirection: 'row', justifyContent: 'space-between' },
  levelItem: { alignItems: 'center', gap: spacing.xxs },
  /** Levels not yet reached are dimmed; the current one stays fully visible. */
  levelOther: { opacity: 0.45 },
  infoButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingVertical: spacing.sm },
}));
