// Subscriptions and consumer law (legal review of 31/12/2026, mock-up approved by the founder): the immediate-start request
// that keeps the 14-day right of withdrawal (Code de la consommation, L221-25), and « Résilier votre contrat » in two steps.
// ⚠️ Texts to be checked by a lawyer.
import { useState } from 'react';
import { View } from 'react-native';

import { ConfirmSheet, Icon, Tappable, Text } from '@/components/ui';
import { useT } from '@/i18n';
import { colors, spacing, themedStyles } from '@/theme';

type ConsentProps = { accepted: boolean; onToggle: () => void; missing?: boolean; testID?: string };

/** Ticked before « S'abonner »: without it, the subscribe buttons only show `WITHDRAWAL_MISSING`. */
export function WithdrawalConsent({ accepted, onToggle, missing, testID = 'withdrawal-consent' }: ConsentProps) {
  return (
    <View style={styles.wrap}>
      <Tappable accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} onPress={onToggle} style={styles.row} testID={testID}>
        <View style={[styles.check, accepted ? styles.checkOn : null, missing && !accepted ? styles.checkMissing : null]}>
          {accepted ? <Icon name="check" size={14} color="textInverse" /> : null}
        </View>
        <Text variant="caption" color="textMuted" style={styles.flex}>
          Je demande que l’abonnement commence tout de suite. Je peux me rétracter pendant 14 jours ; si je le fais, je paie seulement la période déjà utilisée.
        </Text>
      </Tappable>
      {missing && !accepted ? (
        <Text variant="caption" color="danger" testID={`${testID}-missing`}>
          {WITHDRAWAL_MISSING}
        </Text>
      ) : null}
    </View>
  );
}

export const WITHDRAWAL_MISSING = 'Cochez la case pour commencer l’abonnement tout de suite.';

type CancelProps = { product: 'plus' | 'club'; until?: string; busy?: boolean; onConfirm: () => void; testID: string };

/** « Résilier votre contrat »: a sheet that says until when the subscription stays active, then Stripe's cancel page. */
export function CancelSubscription({ product, until, busy, onConfirm, testID }: CancelProps) {
  const [open, setOpen] = useState(false);
  const t = useT();
  return (
    <>
      <Tappable accessibilityRole="button" onPress={() => setOpen(true)} disabled={busy} style={styles.link} testID={testID}>
        <Text variant="callout" color="danger" align="center" style={styles.bold}>
          Résilier votre contrat
        </Text>
      </Tappable>
      <ConfirmSheet
        visible={open}
        title={t(product === 'plus' ? 'Résilier 4PetsGo Plus ?' : 'Résilier l’Owner Club ?')}
        message={
          until
            ? t('Votre abonnement reste actif jusqu’au {0}, puis s’arrête. Aucun autre paiement ne sera pris. Vous recevez une confirmation par e-mail.').replace('{0}', until)
            : 'Votre abonnement reste actif jusqu’à la fin de la période payée, puis s’arrête. Aucun autre paiement ne sera pris. Vous recevez une confirmation par e-mail.'
        }
        confirmLabel="Confirmer la résiliation"
        destructive
        cancelLabel="Garder mon abonnement"
        onConfirm={onConfirm}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const styles = themedStyles(() => ({
  wrap: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  link: { paddingVertical: spacing.sm },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  checkOn: { backgroundColor: colors.primary },
  checkMissing: { borderColor: colors.danger },
}));
