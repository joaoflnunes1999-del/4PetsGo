import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Badge, Button, Card, EmptyState, Icon, Screen, Tappable, Text, type IconName } from '@/components/ui';
import { commissionRateFor } from '@/features/pricing/sitterShare';
import { currencyFor, formatMoney } from '@/features/pricing/pricing';
import { getCity } from '@/features/sitters/cities';
import {
  isProActive,
  PRO_COMMISSION_RATE,
  PRO_PRICE_CENTS,
  yearlyPerMonthCents,
  yearlySavingPercent,
  type ProPlan,
} from '@/features/pro/pro';
import { formatDay, toIsoDay } from '@/lib/dates';
import { openProPortal, refreshPro, subscribePro, type ProState } from '@/lib/payments';
import { isSupabaseConfigured } from '@/lib/supabase';
import { refreshSitters } from '@/store/accountSync';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing } from '@/theme';

const pct = (rate: number) => `${Math.round(rate * 100)} %`;

/**
 * 4PetsGo Pro (founder's decision of 03/12/2026): a monthly or yearly subscription for Pet Sitters, paid on
 * Stripe (web; Apple In-App Purchase on the iPhone comes next). The server decides who is Pro from Stripe's
 * events; this screen only opens Stripe and reads the result.
 */
export default function ProScreen() {
  const bp = useBreakpoint();
  const { pro: back } = useLocalSearchParams<{ pro?: string }>();
  const role = useAppStore((s) => s.role);
  const sitter = useAppStore((s) => s.mySitter);
  const uid = useAppStore((s) => s.sync?.uid);
  const live = isSupabaseConfigured && !!uid;
  const canBuy = Platform.OS === 'web' || !live;
  const [plan, setPlan] = useState<ProPlan>('monthly');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [state, setState] = useState<ProState>();
  const pro = isProActive(sitter?.proUntil);

  // Stripe's answer reaches the server by webhook: back from Checkout, ask a few times until Pro shows.
  useEffect(() => {
    if (!live || role !== 'sitter') return;
    let alive = true;
    let tries = back === 'success' ? 6 : 1;
    const check = async () => {
      const res = await refreshPro();
      if (!alive) return;
      if (res.ok) setState(res.value);
      await refreshSitters();
      tries -= 1;
      if (alive && tries > 0 && !(res.ok && res.value.pro)) setTimeout(check, 2000);
    };
    void check();
    return () => {
      alive = false;
    };
  }, [live, role, back]);

  if (role !== 'sitter' || !sitter) {
    return (
      <Screen back title="4PetsGo Pro">
        <EmptyState icon="award" title="4PetsGo Pro" body="4PetsGo Pro est réservé aux Pet Sitters." />
      </Screen>
    );
  }

  const currency = currencyFor(getCity(sitter.cityId).country);
  const levelRate = commissionRateFor(sitter.pawPoints);
  // A 300 (EUR or CHF) stay: what Pro leaves the Pet Sitter compared with their level's commission.
  const example = 30000;
  const kept = Math.round(example * levelRate) - Math.round(example * PRO_COMMISSION_RATE);

  const subscribe = async () => {
    setError(undefined);
    if (!live) {
      // Demo and E2E (no Supabase project): Pro for a month on this device only.
      const until = new Date(Date.now() + (plan === 'yearly' ? 365 : 30) * 86400_000).toISOString();
      useAppStore.setState({ mySitter: { ...sitter, proUntil: until } });
      return;
    }
    setBusy(true);
    const res = await subscribePro(plan);
    setBusy(false);
    if (!res.ok) setError(res.error);
    else if (res.value === 'returned') void refreshSitters();
  };

  const manage = async () => {
    setError(undefined);
    if (!live) {
      useAppStore.setState({ mySitter: { ...sitter, proUntil: undefined } });
      return;
    }
    setBusy(true);
    const res = await openProPortal();
    setBusy(false);
    if (!res.ok) setError(res.error);
  };

  const benefits: { icon: IconName; title: string; body: string }[] = [
    {
      icon: 'percent',
      title: `Commission de ${pct(PRO_COMMISSION_RATE)} à tous les niveaux`,
      body:
        levelRate > PRO_COMMISSION_RATE
          ? `Au lieu de ${pct(levelRate)} aujourd’hui : sur une garde de ${formatMoney(example, currency)}, vous gardez ${formatMoney(kept, currency)} de plus.`
          : 'Votre niveau vous donne déjà la commission la plus basse : elle reste la même.',
    },
    { icon: 'bar-chart-2', title: 'Statistiques complètes', body: 'Sur 30 et 90 jours : réponse, prix de votre zone, avis, revenus et conseils.' },
    { icon: 'map-pin', title: 'La demande dans votre zone', body: 'Combien de propriétaires cherchent un Pet Sitter près de chez vous.' },
    { icon: 'trending-up', title: 'En avant dans la recherche', body: 'Deux places au plus en tête de liste, partagées chaque jour entre les Pet Sitters Pro.' },
    { icon: 'mci:check-decagram', title: 'Badge Pro', body: 'Sur votre profil et dans la recherche.' },
  ];

  return (
    <Screen back title="4PetsGo Pro">
      {back === 'success' ? (
        <Card tone="muted" style={styles.card} testID="pro-welcome">
          <Text variant="title">{pro ? 'Bienvenue dans 4PetsGo Pro' : 'Paiement reçu, activation en cours…'}</Text>
          <Text variant="callout" color="textMuted">
            Votre commission de 1 % s’applique aux missions confirmées à partir de maintenant.
          </Text>
        </Card>
      ) : back === 'cancel' ? (
        <Text variant="callout" color="textMuted" testID="pro-cancelled">
          Paiement annulé : rien n’a été prélevé.
        </Text>
      ) : null}

      <View style={styles.hero}>
        <Badge label="Pro" tone="pro" icon="mci:check-decagram" />
        <Text variant="displayM">Gagnez plus à chaque mission</Text>
        <Text variant="body" color="textMuted">
          Votre niveau reste la réputation gagnée par vos missions : les Paw Points ne s’achètent jamais. Pro vous donne les outils et la commission la plus basse.
        </Text>
      </View>

      <Card style={styles.card}>
        {benefits.map((b) => (
          <View key={b.title} style={styles.benefit}>
            <View style={styles.benefitIcon}>
              <Icon name={b.icon} size={18} color="primary" />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong">{b.title}</Text>
              <Text variant="caption" color="textMuted">
                {b.body}
              </Text>
            </View>
          </View>
        ))}
      </Card>

      {pro ? (
        <Card style={styles.card} testID="pro-active">
          <View style={styles.row}>
            <Icon name="mci:check-decagram" size={22} color="primary" />
            <Text variant="title" style={styles.flex}>
              Vous êtes 4PetsGo Pro
            </Text>
          </View>
          <Text variant="callout" color="textMuted">
            {state?.cancelAtPeriodEnd
              ? `Abonnement résilié : Pro jusqu’au ${formatDay(toIsoDay(new Date(sitter.proUntil!)))}.`
              : `Prochain renouvellement le ${formatDay(toIsoDay(new Date(sitter.proUntil!)))}.`}
          </Text>
          {!live ? (
            <Text variant="caption" color="textMuted">
              Mode démo : Pro sur cet appareil seulement, sans paiement.
            </Text>
          ) : null}
          {canBuy || state?.pro ? (
            <Button
              label={live ? 'Gérer mon abonnement' : 'Arrêter Pro (démo)'}
              variant="secondary"
              icon="settings"
              loading={busy}
              onPress={manage}
              testID="pro-manage"
            />
          ) : null}
        </Card>
      ) : canBuy ? (
        <Card style={styles.card} testID="pro-plans">
          {(['monthly', 'yearly'] as const).map((p) => (
            <Tappable
              key={p}
              accessibilityRole="radio"
              accessibilityState={{ selected: plan === p }}
              onPress={() => setPlan(p)}
              style={[styles.plan, plan === p ? styles.planOn : null]}
              testID={`pro-plan-${p}`}>
              <View style={[styles.radio, plan === p ? styles.radioOn : null]} />
              <View style={styles.flex}>
                <Text variant="bodyStrong">{p === 'monthly' ? 'Mensuel' : 'Annuel'}</Text>
                <Text variant="caption" color="textMuted">
                  {p === 'monthly'
                    ? 'Le 2e mois vous est offert après le premier paiement.'
                    : `Soit ${formatMoney(yearlyPerMonthCents(), currency)} par mois.`}
                </Text>
              </View>
              <View style={styles.price}>
                <Text variant="title" raw>
                  {formatMoney(PRO_PRICE_CENTS[p], currency)}
                </Text>
                <Text variant="caption" color="textMuted">
                  {p === 'monthly' ? '/ mois' : '/ an'}
                </Text>
              </View>
              {p === 'yearly' ? <Badge label={`−${yearlySavingPercent()} %`} tone="accent" /> : null}
            </Tappable>
          ))}
          <Button
            label={
              plan === 'monthly'
                ? `S’abonner · ${formatMoney(PRO_PRICE_CENTS.monthly, currency)} / mois`
                : `S’abonner · ${formatMoney(PRO_PRICE_CENTS.yearly, currency)} / an`
            }
            icon="mci:check-decagram"
            loading={busy}
            onPress={subscribe}
            testID="pro-subscribe"
          />
          <Text variant="caption" color="textMuted">
            Sans engagement : résiliable à tout moment, Pro reste actif jusqu’à la fin de la période payée. Paiement sécurisé par Stripe.
          </Text>
          {!live ? (
            <Text variant="caption" color="textMuted">
              Mode démo : Pro s’active sur cet appareil, sans paiement.
            </Text>
          ) : null}
        </Card>
      ) : null}

      {error ? (
        <Text variant="callout" color="danger" testID="pro-error">
          {error}
        </Text>
      ) : null}
      <Button label="Voir mes statistiques" variant="ghost" icon="bar-chart-2" onPress={() => router.push(bp === 'phone' ? '/stats' : '/statistics')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.md },
  hero: { gap: spacing.sm, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  benefit: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  benefitIcon: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: colors.brandSurface, alignItems: 'center', justifyContent: 'center' },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  planOn: { borderColor: colors.action, backgroundColor: colors.brandSurface },
  radio: { width: 20, height: 20, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.border },
  radioOn: { borderColor: colors.action, borderWidth: 6 },
  price: { alignItems: 'flex-end' },
});
