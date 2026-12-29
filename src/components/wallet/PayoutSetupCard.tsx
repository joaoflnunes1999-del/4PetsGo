import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Icon, Text } from '@/components/ui';
import { openStripeAccount, stripeAccountStatus, type StripeAccountStatus } from '@/lib/payments';
import { spacing } from '@/theme';

/**
 * Pet Sitter's payouts on Stripe (founder's decision of 02/12/2026): one button to give Stripe their identity and
 * bank account (Stripe-hosted, never stored by 4PetsGo); then the state, and their Stripe space for payouts.
 * Shown only with a real account (the demo has no Stripe). A Pet Sitter living in the EU gives their tax number first
 * (`TaxCard`, DAC7, 29/12/2026): the button waits for it, and the server refuses (`TAX_INFO_REQUIRED`).
 */
export function PayoutSetupCard({ taxReady }: { taxReady: boolean }) {
  const { stripe } = useLocalSearchParams<{ stripe?: string }>();
  const [status, setStatus] = useState<StripeAccountStatus>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const load = useCallback(
    () =>
      stripeAccountStatus().then((res) => {
        if (res.ok) setStatus(res.value);
        else setError(res.error);
      }),
    [],
  );

  // Read again when coming back from Stripe (?stripe=return or refresh).
  useEffect(() => {
    let live = true;
    stripeAccountStatus().then((res) => {
      if (!live) return;
      if (res.ok) setStatus(res.value);
      else setError(res.error);
    });
    return () => {
      live = false;
    };
  }, [stripe]);

  const open = async (action: 'onboard' | 'dashboard') => {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    const res = await openStripeAccount(action);
    if (!res.ok) setError(res.error);
    else if (res.value !== 'redirecting') await load();
    setBusy(false);
  };

  if (!status && !error) return null;
  const ready = !!status?.transfersEnabled && !!status?.payoutsEnabled;
  const started = !!status?.connected;

  return (
    <Card style={styles.card} testID="payout-setup">
      <View style={styles.row}>
        <Icon name={ready ? 'check-circle' : 'credit-card'} size={20} color={ready ? 'success' : 'text'} />
        <Text variant="title" style={styles.flex}>
          {ready ? 'Virements activés' : 'Recevoir mes paiements'}
        </Text>
      </View>
      <Text variant="callout" color="textMuted">
        {ready
          ? 'Vos rémunérations sont versées automatiquement sur votre compte bancaire dès que la mission est terminée.'
          : started
            ? 'Il manque quelques informations à Stripe pour vous verser vos rémunérations.'
            : 'Pour être payé, indiquez votre identité et votre IBAN à Stripe, notre partenaire de paiement. Cela prend environ 3 minutes.'}
      </Text>
      {ready ? (
        <Button label="Voir mes virements sur Stripe" icon="external-link" variant="secondary" loading={busy} onPress={() => open('dashboard')} testID="payout-dashboard" />
      ) : (
        <Button
          label={started ? 'Compléter mes informations' : 'Configurer mes paiements'}
          icon="arrow-right"
          loading={busy}
          disabled={!taxReady}
          onPress={() => open('onboard')}
          testID="payout-onboard"
        />
      )}
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
