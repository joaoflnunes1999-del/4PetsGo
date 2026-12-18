import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, Icon, Text } from '@/components/ui';
import { colors, radius, spacing, themedStyles } from '@/theme';

/**
 * Profile card for a member with no address (founder's request of 09/12/2026): the other party receives it once a
 * mission is confirmed; without it, a Pet Sitter cannot accept and an Owner cannot pay.
 */
export function AddAddressCard({ role }: { role: 'owner' | 'sitter' }) {
  return (
    <Card style={styles.card} testID="profile-add-address">
      <View style={styles.head}>
        <View style={styles.icon}>
          <Icon name="map-pin" size={20} color="danger" />
        </View>
        <View style={styles.flex}>
          <Text variant="title">Ajoutez votre adresse</Text>
          <Text variant="caption" color="textMuted">
            {role === 'sitter'
              ? 'Le propriétaire la reçoit quand une mission est confirmée. Sans adresse, vous ne pouvez pas accepter de mission.'
              : 'Le Pet Sitter la reçoit quand une mission est confirmée. Sans adresse, vous ne pouvez pas payer de mission.'}
          </Text>
        </View>
      </View>
      <Button label="Ajouter mon adresse" icon="plus" onPress={() => router.push('/profile/edit')} testID="profile-add-address-go" />
    </Card>
  );
}

const styles = themedStyles(() => ({
  card: { gap: spacing.md, borderColor: colors.danger },
  head: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  icon: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
}));
