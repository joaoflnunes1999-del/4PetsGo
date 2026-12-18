import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Icon, Text, ConcentricView } from '@/components/ui';
import { colors, radius, spacing, themedStyles } from '@/theme';

/**
 * Contrat de garde in the Owner's mission chat (founder's decision of 04/12/2026): a PDF pre-filled with the
 * mission and both profiles, in two copies to sign at the hand-over. Print it as it is, or fill it in the app first.
 */
export function ContractCard({ requestId }: { requestId: string }) {
  const open = (print?: boolean) => router.push({ pathname: '/mission/contract/[id]', params: print ? { id: requestId, print: '1' } : { id: requestId } });
  return (
    <ConcentricView style={styles.card} testID="contract-card">
      <View style={styles.row}>
        <View style={styles.icon}>
          <Icon name="file-text" size={18} color="primary" />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">Contrat de garde</Text>
          <Text variant="caption" color="textMuted">
            Prêt à imprimer en deux exemplaires, un pour vous et un pour le Pet Sitter, à signer à la remise.
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        <View style={styles.flex}>
          <Button label="Remplir dans l’app" size="sm" icon="edit-3" onPress={() => open()} testID="contract-fill" />
        </View>
        <View style={styles.flex}>
          <Button label="Imprimer tel quel" size="sm" variant="secondary" icon="printer" onPress={() => open(true)} testID="contract-print-now" />
        </View>
      </View>
    </ConcentricView>
  );
}

const styles = themedStyles(() => ({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: spacing.sm, marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icon: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: colors.brandSurface, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  flex: { flex: 1, minWidth: 140 },
}));
