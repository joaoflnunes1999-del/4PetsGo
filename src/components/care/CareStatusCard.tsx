import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, Icon, Text, ConcentricView } from '@/components/ui';
import type { PetProfile } from '@/domain/types';
import { careSigned } from '@/features/care/careSheet';
import { formatDateTime } from '@/lib/dates';
import { colors, radius, spacing, themedStyles } from '@/theme';

/**
 * The care sheet's state on the pet's profile (09/12/2026): signed (date, « Modifier » asks for a new signature) or
 * to fill in and sign (a pet created before the rule, or a sheet changed since): no request for it until signed.
 */
export function CareStatusCard({ pet }: { pet: PetProfile }) {
  const open = () => router.push({ pathname: '/pet/[id]/care', params: { id: pet.id } });
  if (careSigned(pet)) {
    return (
      <Card tone="primarySoft" style={styles.card} testID="care-signed">
        <View style={styles.row}>
          <Icon name="check-circle" size={18} color="primary" />
          <Text variant="bodyStrong" color="primary" style={styles.flex}>
            Fiche de soins signée
          </Text>
        </View>
        <Text variant="caption" color="textMuted">
          {`Le ${formatDateTime(pet.care.signedAt!)} · Modifier demande une nouvelle signature.`}
        </Text>
        <Button label="Modifier la fiche de soins" icon="edit-2" variant="ghost" size="sm" fullWidth={false} onPress={open} testID="care-edit" />
      </Card>
    );
  }
  return (
    <ConcentricView style={styles.todo} testID="care-unsigned">
      <View style={styles.row}>
        <Icon name="alert-triangle" size={18} color="warning" />
        <Text variant="bodyStrong" style={styles.flex}>
          Fiche de soins à remplir et signer
        </Text>
      </View>
      <Text variant="caption" color="textMuted">
        {`Obligatoire avant d’envoyer une demande pour ${pet.name}.`}
      </Text>
      <Button label="Remplir la fiche de soins" size="sm" fullWidth={false} onPress={open} testID="care-fill" />
    </ConcentricView>
  );
}

const styles = themedStyles(() => ({
  card: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  todo: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.warning,
    backgroundColor: colors.warningSoft,
  },
}));
