import { StyleSheet, View } from 'react-native';

import { LevelIcon } from '@/components/levels/LevelIcon';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { Tappable, Text } from '@/components/ui';
import { ProBadge } from '@/components/pro/ProBadge';
import type { SitterProfile } from '@/domain/types';
import { levelProgress } from '@/features/levels/levels';
import { isProActive } from '@/features/pro/pro';
import { colors, radius, spacing } from '@/theme';

/**
 * Side menu, Pet Sitter (founder's request, 03/12/2026): the « Profil » entry shows who they are: their photo with
 * their level's paw, their username with the Pro seal in front, and a progress bar of Paw Points towards the next
 * level. On a tablet's narrow rail, only the photo and the paw.
 */
export function ProfileNavItem({ sitter, focused, wide, onPress }: { sitter: SitterProfile; focused: boolean; wide: boolean; onPress: () => void }) {
  const { level, next, progress, remaining } = levelProgress(sitter.pawPoints);
  const pro = isProActive(sitter.proUntil);
  return (
    <Tappable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={`Profil · ${sitter.handle} · Niveau ${level.name}`}
      onPress={onPress}
      testID="sidenav-profile"
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.item,
        !wide && styles.itemRail,
        focused ? styles.active : hovered ? styles.hover : null,
        pressed ? styles.pressed : null,
      ]}>
      <View>
        <SitterAvatar sitter={sitter} size={wide ? 48 : 44} />
        <View style={styles.level}>
          <LevelIcon level={level.id} size={wide ? 22 : 20} />
        </View>
      </View>
      {wide ? (
        <View style={styles.body}>
          <View style={styles.nameRow}>
            {pro ? (
              <View testID="sidenav-pro">
                <ProBadge compact />
              </View>
            ) : null}
            <Text variant="bodyStrong" raw numberOfLines={1} style={styles.flex}>
              {sitter.handle}
            </Text>
          </View>
          <View style={styles.track} accessibilityLabel={next ? `Encore ${remaining} Paw Points pour atteindre ${next.name}.` : level.name}>
            <View style={[styles.fill, { width: `${Math.max(4, progress * 100)}%` }]} />
          </View>
          <View style={styles.nameRow} testID="sidenav-level">
            <Text variant="caption" color="textMuted" raw style={styles.flex} numberOfLines={1}>
              {level.name}
            </Text>
            {next ? (
              <Text variant="caption" color="textMuted" raw>
                {`${sitter.pawPoints} / ${next.minPoints}`}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
    </Tappable>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.lg, marginBottom: spacing.sm },
  itemRail: { justifyContent: 'center', paddingHorizontal: 0 },
  active: { backgroundColor: colors.brandSurface },
  hover: { backgroundColor: colors.groupedBackground },
  pressed: { opacity: 0.7 },
  level: { position: 'absolute', right: -6, bottom: -4, backgroundColor: colors.surface, borderRadius: radius.pill, padding: 1 },
  body: { flex: 1, gap: spacing.xxs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  flex: { flex: 1 },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.pill, backgroundColor: colors.accent },
});
