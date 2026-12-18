import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Icon, Text, ConcentricView } from '@/components/ui';
import { OWNER_ADDRESS_NOTICE, SITTER_ADDRESS_NOTICE } from '@/features/address/memberAddress';
import { colors, radius, spacing, themedStyles } from '@/theme';

/**
 * What happens to the address (founder's request of 09/12/2026): shown at sign-up next to the address, in the profile
 * editor and before a Pet Sitter accepts an offer.
 */
export function AddressNotice({ role, testID }: { role: 'owner' | 'sitter'; testID?: string }) {
  return (
    <View style={styles.box} testID={testID}>
      <Icon name="lock" size={16} color="primary" />
      <Text variant="caption" style={styles.text}>
        {role === 'sitter' ? SITTER_ADDRESS_NOTICE : OWNER_ADDRESS_NOTICE}
      </Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.brandSurface,
  },
  text: { flex: 1 },
  missing: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.surface },
  missingHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
}));

/** No address yet: a Pet Sitter cannot accept, an Owner cannot pay (the other party needs it once confirmed). */
export function AddressMissing({ role, testID }: { role: 'owner' | 'sitter'; testID?: string }) {
  return (
    <ConcentricView style={styles.missing} testID={testID}>
      <View style={styles.missingHead}>
        <Icon name="map-pin" size={16} color="danger" />
        <Text variant="callout" color="danger" style={styles.text}>
          {role === 'sitter' ? 'Ajoutez votre adresse pour accepter une mission.' : 'Ajoutez votre adresse pour payer la mission.'}
        </Text>
      </View>
      <Button label="Ajouter mon adresse" icon="plus" variant="secondary" size="sm" onPress={() => router.push('/profile/edit')} testID={testID ? `${testID}-add` : undefined} />
    </ConcentricView>
  );
}
