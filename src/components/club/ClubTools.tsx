import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconName, Tappable, Text } from '@/components/ui';
import { colors, radius, shadow, spacing, themedStyles } from '@/theme';

type Tool = { icon: IconName; label: string; href: '/my-planner' | '/my-alerts' | '/my-savings'; testID: string };

const TOOLS: Tool[] = [
  { icon: 'calendar-heart', label: 'Planifier mes vacances', href: '/my-planner', testID: 'profile-planner' },
  { icon: 'bell', label: 'Mes alertes', href: '/my-alerts', testID: 'profile-alerts' },
  { icon: 'piggy-bank-outline', label: 'Mes économies', href: '/my-savings', testID: 'profile-savings' },
];

/**
 * « Outils du Club » on the Owner's Profile (version 3a chosen by the founder on 31/12/2026, replaces the three rows with a
 * Club seal each): one title with the crown, then three tiles side by side; a small lock while the Owner is not a member,
 * and the red bubble of unread alerts (founder's request, 09/12/2026).
 */
export function ClubTools({ member, unread }: { member: boolean; unread: number }) {
  const router = useRouter();
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Icon name="crown" size={16} color="accent" />
        <Text variant="bodyStrong" accessibilityRole="header">
          Outils du Club
        </Text>
      </View>
      <View style={styles.row}>
        {TOOLS.map((tool) => (
          <Tappable key={tool.href} accessibilityRole="button" accessibilityLabel={tool.label} onPress={() => router.push(tool.href)} style={styles.tile} testID={tool.testID}>
            {member ? null : (
              <View style={styles.lock}>
                <Icon name="lock" size={14} color="textSubtle" />
              </View>
            )}
            {tool.href === '/my-alerts' && unread ? (
              <View style={styles.unread} testID={`${tool.testID}-count`}>
                <Text variant="caption" color="textInverse" raw style={styles.unreadText}>
                  {unread > 99 ? '99+' : String(unread)}
                </Text>
              </View>
            ) : null}
            <View style={styles.circle}>
              <Icon name={tool.icon} size={22} color="primary" />
            </View>
            <Text variant="label" align="center" numberOfLines={3}>
              {tool.label}
            </Text>
          </Tappable>
        ))}
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xxs },
  row: { flexDirection: 'row', gap: spacing.sm },
  tile: { flex: 1, alignItems: 'center', gap: spacing.sm, paddingTop: spacing.lg, paddingBottom: spacing.md, paddingHorizontal: spacing.xs, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadow.card },
  lock: { position: 'absolute', top: spacing.sm, right: spacing.sm },
  unread: { position: 'absolute', top: spacing.xs, right: spacing.xs, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  unreadText: { fontWeight: '800' },
  circle: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
}));
