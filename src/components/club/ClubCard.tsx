import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Icon, Tappable, Text } from '@/components/ui';
import { colors, gradients, radius, shadow, spacing, themedStyles } from '@/theme';

/** Entry to the Owner Club on the Owner's Profile: a gold card with the crown (the Owners' twin of the Pro card). */
export function ClubCard({ onPress }: { onPress: () => void }) {
  return (
    <Tappable accessibilityRole="button" accessibilityLabel="Owner Club" onPress={onPress} style={styles.card} testID="profile-club">
      <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.round]} />
      <View style={styles.seal}>
        <Icon name="mci:crown" size={26} color="onGold" />
      </View>
      <View style={styles.body}>
        <Text variant="bodyStrong" color="onAccent">Rejoindre l’Owner Club</Text>
        <Text variant="caption" color="onAccent">L’agenda de tous les Pet Sitters pour planifier vos vacances, 5 fois moins de frais (2 % au lieu de 10 %), demandes prioritaires et alertes.</Text>
      </View>
      <Icon name="chevron-right" size={20} color="onAccent" />
    </Tappable>
  );
}

const styles = themedStyles(() => ({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  round: { borderRadius: radius.lg },
  seal: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: colors.goldSeal, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: spacing.xxs },
}));
