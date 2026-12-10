import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Icon, Sheet, Tappable, Text } from '@/components/ui';
import { PayoutSetupCard } from '@/components/wallet/PayoutSetupCard';
import { SERVICE_LABELS, currencyFor, formatMoney } from '@/features/pricing/pricing';
import { getCity } from '@/features/sitters/cities';
import { commissionRateFor } from '@/features/pricing/sitterShare';
import { walletLines, walletTotals, type WalletState } from '@/features/wallet/wallet';
import { formatRange } from '@/lib/dates';
import { ProBadge } from '@/components/pro/ProBadge';
import { useAppStore } from '@/store/useAppStore';
import { colors, spacing } from '@/theme';

const AWAITING = { label: 'Paiement en attente', icon: 'clock' as const };
const STATE: Record<WalletState, { label: string; icon: 'lock' | 'check-circle' | 'send' }> = {
  held: { label: 'Retenu', icon: 'lock' },
  available: { label: 'Disponible', icon: 'check-circle' },
  paid_out: { label: 'Versé', icon: 'send' },
};

/**
 * Pet Sitter wallet (founder's request, 02/12/2026), shown in Demandes under « Mes clients » since 10/12/2026 (no wallet
 * screen): « Mes revenus » (Pro), the available balance, and the pay of accepted missions greyed out ("held") until the
 * Owner types the end-of-mission code, with an "i" explaining why. Amounts are what the Pet Sitter receives
 * (commission already taken off). Data: the server's missions and wallet entries when signed in, the demo missions of
 * this device otherwise.
 */
export function WalletSection({ children }: { children?: ReactNode }) {
  const mySitter = useAppStore((s) => s.mySitter);
  const requests = useAppStore((s) => s.requests);
  const chats = useAppStore((s) => s.chats);
  const server = useAppStore((s) => s.wallet);
  const signedIn = useAppStore((s) => !!s.sync?.uid);
  const [why, setWhy] = useState(false);
  if (!mySitter) return null;

  const localStatus = Object.fromEntries(Object.entries(chats).map(([id, c]) => [id, c.status]));
  const lines = walletLines({ requests, sitterId: mySitter.id, commissionRate: commissionRateFor(mySitter.pawPoints, mySitter.proUntil), server, localStatus });
  const totals = walletTotals(lines);
  // No mission yet: a zero balance in the currency of the Pet Sitter's country.
  const shown = totals.length ? totals : [{ currency: currencyFor(getCity(mySitter.cityId).country), heldCents: 0, availableCents: 0, paidOutCents: 0 }];

  return (
    <View style={styles.section} testID="requests-wallet">
      {/* One compact card (founder's requests, 10/12/2026): the title, per currency the available balance with the held
          amount beside it, then « Mes revenus » (Pro). */}
      <Card style={styles.balance}>
        <Text variant="title">Portefeuille</Text>
        {shown.map((t) => (
          <View key={t.currency} style={styles.amounts} testID={`wallet-balance-${t.currency}`}>
            <View style={styles.flex}>
              <Text variant="caption" color="textMuted">
                Solde disponible
              </Text>
              <Text variant="displayM" testID={`wallet-available-${t.currency}`}>
                {formatMoney(t.availableCents, t.currency)}
              </Text>
              {t.paidOutCents ? (
                <Text variant="caption" color="textMuted">
                  {`Déjà versé : ${formatMoney(t.paidOutCents, t.currency)}`}
                </Text>
              ) : null}
            </View>
            {/* Held money: greyed out, with an "i" saying why (founder's request). */}
            <Tappable accessibilityRole="button" accessibilityLabel="Pourquoi ce montant est retenu ?" onPress={() => setWhy(true)} style={styles.held} testID="wallet-held-info">
              <View style={styles.heldLabel}>
                <Icon name="lock" size={12} color="textSubtle" />
                <Text variant="caption" color="textMuted">
                  Retenu
                </Text>
                <Icon name="info" size={12} color="textSubtle" />
              </View>
              <Text variant="bodyStrong" style={styles.heldAmount} testID={`wallet-held-${t.currency}`}>
                {formatMoney(t.heldCents, t.currency)}
              </Text>
            </Tappable>
          </View>
        ))}
        {/* « Mes revenus » (Pro) at the bottom of the card (founder's request, 10/12/2026). */}
        <View style={styles.divider} />
        <Tappable accessibilityRole="button" accessibilityLabel="Mes revenus" onPress={() => router.push('/my-revenues')} style={styles.revenues} testID="pro-tool-revenues">
          <Icon name="mci:finance" size={20} color="primary" />
          <Text variant="bodyStrong" style={styles.flex}>
            Mes revenus
          </Text>
          <ProBadge compact />
          <Icon name="chevron-right" size={20} color="textSubtle" />
        </Tappable>
      </Card>
      {/* What the screen puts right under the card (Demandes: « Mes clients »). */}
      {children}

      {/* Payouts through Stripe: real accounts only (the demo has no Stripe). */}
      {signedIn ? <PayoutSetupCard /> : null}

      {/* No mission yet: nothing (founder's request, 08/12/2026); the list and its title come with the first mission. */}
      {lines.length === 0 ? null : (
        <Text variant="bodyStrong">Vos missions</Text>
      )}
      {lines.length === 0 ? null : (
        <Card padded={false} style={styles.list} testID="wallet-lines">
          {lines.map((l, i) => {
            // Accepted but not paid yet: "Paiement en attente" (the mission is only confirmed).
            const st = l.awaitingPayment && l.state === 'held' ? AWAITING : STATE[l.state];
            const held = l.state === 'held';
            return (
              <Tappable
                key={l.requestId}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/request/[id]', params: { id: l.requestId } })}
                style={[styles.row, i > 0 ? styles.rowDivider : null]}
                testID={`wallet-line-${l.requestId}`}>
                <View style={styles.flex}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {SERVICE_LABELS[l.service]}
                  </Text>
                  <Text variant="caption" color="textMuted" numberOfLines={1}>
                    {formatRange(l.startDate, l.service === 'dogWalking' ? 1 : l.days)}
                  </Text>
                  {l.petNames || l.ownerName ? (
                    <Text variant="caption" color="textMuted" raw numberOfLines={1}>
                      {[l.petNames, l.ownerName ? `@${l.ownerName}` : ''].filter(Boolean).join(' · ')}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.right}>
                  <Text variant="bodyStrong" style={held ? styles.heldAmount : null}>
                    {formatMoney(l.amountCents, l.currency)}
                  </Text>
                  <View style={styles.state} testID={`wallet-state-${l.requestId}-${l.state}`}>
                    <Icon name={st.icon} size={12} color={held ? 'textSubtle' : l.state === 'available' ? 'success' : 'textMuted'} />
                    <Text variant="caption" color={held ? 'textMuted' : l.state === 'available' ? 'success' : 'textMuted'}>
                      {st.label}
                    </Text>
                  </View>
                </View>
              </Tappable>
            );
          })}
        </Card>
      )}

      <Sheet visible={why} onClose={() => setWhy(false)} title="Montant retenu jusqu’à la fin de la mission">
        <View style={styles.why}>
          <Icon name="lock" size={28} color="textMuted" />
          <Text variant="body" align="center">
            Dès qu’une mission est acceptée, sa rémunération apparaît ici, en gris. Elle reste retenue par 4PetsGo jusqu’à la fin de la
            mission (code de fin pour une garde, confirmation du propriétaire ou 24 h pour une visite ou une promenade), puis elle vous est versée.
          </Text>
          <Text variant="caption" color="textMuted" align="center">
            Les montants affichés sont ce que vous recevrez, commission 4PetsGo déduite.
          </Text>
        </View>
        <Button label="Compris" variant="secondary" onPress={() => setWhy(false)} testID="wallet-held-ok" />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  balance: { gap: spacing.sm },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  revenues: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  amounts: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  held: { alignItems: 'flex-end', gap: 2, minHeight: 44, justifyContent: 'flex-end' },
  heldLabel: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heldAmount: { color: colors.textSubtle },
  flex: { flex: 1, gap: 2 },
  list: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  right: { alignItems: 'flex-end', gap: 2 },
  state: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  why: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
});
