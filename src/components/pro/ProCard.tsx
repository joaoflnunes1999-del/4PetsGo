import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Icon, Tappable, Text } from '@/components/ui';
import { colors, gradients, radius, shadow, spacing, themedStyles } from '@/theme';

/**
 * Entry to 4PetsGo Pro on the Pet Sitter's Profile: a forest-gradient card with a gold seal, so the offer stands
 * out from the plain cards around it. The commission is never named here (founder's rule for the Profile tab).
 */
export function ProCard({ active, onPress }: { active: boolean; onPress: () => void }) {
  return (
    <Tappable accessibilityRole="button" accessibilityLabel="4PetsGo Plus" onPress={onPress} style={styles.card} testID="profile-pro">
      <LinearGradient colors={gradients.action} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.round]} />
      <View style={styles.seal}>
        <Icon name="mci:check-decagram" size={26} color="accent" />
      </View>
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text variant="bodyStrong" color="cream">
            {active ? 'Vous êtes 4PetsGo Plus' : 'Passer à 4PetsGo Plus'}
          </Text>
          <View style={styles.pill}>
            <Text variant="badge" color="text">
              Plus
            </Text>
          </View>
        </View>
        <Text variant="caption" color="creamSoft">
          {active ? 'Statistiques complètes, badge Plus et place en avant.' : 'Gagnez plus à chaque mission, avec les statistiques complètes et le badge Plus.'}
        </Text>
      </View>
      <Icon name="chevron-right" size={20} color="cream" />
    </Tappable>
  );
}

const styles = themedStyles(() => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...shadow.action,
  },
  round: { borderRadius: radius.lg },
  seal: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.creamGlass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: spacing.xxs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  pill: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 },
}));
