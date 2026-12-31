import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { PricingGround, PricingTable, type PlanCard, type PlanFeature } from '@/components/pricing/PricingTable';
import { Badge, Button, Card, EmptyState, Icon, Screen, Text, type IconName } from '@/components/ui';
import { ProBadge } from '@/components/pro/ProBadge';
import type { Currency, SitterProfile } from '@/domain/types';
import { levelFor } from '@/features/levels/levels';
import { commissionRateFor } from '@/features/pricing/sitterShare';
import { currencyFor, formatMoney } from '@/features/pricing/pricing';
import { getCity } from '@/features/sitters/cities';
import { twelveMonthsCents, yearlyPerMonthCents, yearlySavingPercent } from '@/features/pricing/plans';
import { isProActive, PRO_COMMISSION_RATE, PRO_PRICE_CENTS, type ProPlan } from '@/features/pro/pro';
import { formatDay, toIsoDay } from '@/lib/dates';
import { CancelSubscription, WithdrawalConsent } from '@/components/subscription/Withdrawal';
import { openProPortal, refreshPro, subscribePro, type ProState } from '@/lib/payments';
import { isSupabaseConfigured } from '@/lib/supabase';
import { refreshSitters } from '@/store/accountSync';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, radius, shadow, spacing, themedStyles } from '@/theme';

const pct = (rate: number) => `${Math.round(rate * 100)} %`;
/** Demo and E2E: the end of a subscription started now. */
const demoUntil = (days: number) => new Date(Date.now() + days * 86400_000).toISOString();

/**
 * 4PetsGo Pro (founder's decision of 03/12/2026): a monthly or yearly subscription for Pet Sitters, paid on
 * Stripe (web; Apple In-App Purchase on the iPhone comes next). Before subscribing, a pricing table (Gratuit ·
 * Annuel · Mensuel, founder's request of 17/12/2026). The server decides who is Pro from Stripe's events; this
 * screen only opens Stripe and reads the result.
 */
export default function ProScreen() {
  const bp = useBreakpoint();
  const { pro: back } = useLocalSearchParams<{ pro?: string }>();
  const role = useAppStore((s) => s.role);
  const sitter = useAppStore((s) => s.mySitter);
  const uid = useAppStore((s) => s.sync?.uid);
  const live = isSupabaseConfigured && !!uid;
  const canBuy = Platform.OS === 'web' || !live;
  const [busy, setBusy] = useState<ProPlan | 'manage' | 'cancel'>();
  const [consent, setConsent] = useState(false);
  const [consentMissing, setConsentMissing] = useState(false);
  const [error, setError] = useState<string>();
  const [state, setState] = useState<ProState>();
  const pro = isProActive(sitter?.proUntil);

  // Read once when the screen opens (and back from Checkout): `refreshPro` asks Stripe itself and writes the
  // subscription on the server, so the answer does not wait for the webhook and nothing is asked again on a timer.
  useEffect(() => {
    if (!live || role !== 'sitter') return;
    let alive = true;
    void refreshPro().then(async (res) => {
      if (!alive) return;
      if (res.ok) setState(res.value);
      else setError(res.error);
      await refreshSitters();
    });
    return () => {
      alive = false;
    };
  }, [live, role, back]);

  if (role !== 'sitter' || !sitter) {
    return (
      <Screen back title="4PetsGo Plus">
        <EmptyState icon="award" title="4PetsGo Plus" body="4PetsGo Plus est réservé aux Pet Sitters." />
      </Screen>
    );
  }

  const currency = currencyFor(getCity(sitter.cityId).country);
  const levelRate = commissionRateFor(sitter.pawPoints);
  // A 300 (EUR or CHF) stay: what Pro leaves the Pet Sitter compared with their level's commission.
  const example = 30000;
  const kept = Math.round(example * levelRate) - Math.round(example * PRO_COMMISSION_RATE);

  const subscribe = async (plan: ProPlan) => {
    setError(undefined);
    if (!consent) {
      setConsentMissing(true);
      return;
    }
    if (!live) {
      // Demo and E2E (no Supabase project): Pro for a month on this device only.
      useAppStore.setState({ mySitter: { ...sitter, proUntil: demoUntil(plan === 'yearly' ? 365 : 30) } });
      return;
    }
    setBusy(plan);
    const res = await subscribePro(plan);
    setBusy(undefined);
    if (!res.ok) setError(res.error);
    else if (res.value === 'returned') void refreshSitters();
  };

  const manage = async (flow?: 'cancel') => {
    setError(undefined);
    if (!live) {
      useAppStore.setState({ mySitter: { ...sitter, proUntil: undefined } });
      return;
    }
    setBusy(flow ?? 'manage');
    const res = await openProPortal(flow);
    setBusy(undefined);
    if (!res.ok) setError(res.error);
  };

  const money = (cents: number) => formatMoney(cents, currency);
  const paid: PlanFeature[] = [
    { ok: true, text: 'Demandes, chat et paiements' },
    { ok: true, text: `Commission ${pct(PRO_COMMISSION_RATE)} à tous les niveaux` },
    { ok: true, text: 'Statistiques complètes' },
    { ok: true, text: 'Agenda Plus' },
    { ok: true, text: 'Badge Plus et « En avant »' },
    { ok: true, text: 'Stories et vitrine' },
    { ok: true, text: 'Mes clients, revenus, extras' },
  ];
  const free: PlanFeature[] = [
    { ok: true, text: 'Demandes, chat et paiements' },
    { ok: true, text: 'Commission 5 → 1 % selon le niveau' },
    { ok: false, text: `Commission ${pct(PRO_COMMISSION_RATE)}` },
    ...paid.slice(2).map((f) => ({ ...f, ok: false })),
  ];
  const plans: PlanCard[] = [
    { id: 'free', name: 'Gratuit', price: money(0), note: 'Pour toujours', features: free, cta: { label: 'Votre plan actuel', kind: 'glass', testID: 'pro-plan-free' } },
    {
      id: 'yearly',
      name: 'Annuel',
      hot: true,
      price: money(PRO_PRICE_CENTS.yearly),
      period: '/ an',
      was: money(twelveMonthsCents(PRO_PRICE_CENTS.monthly)),
      note: `soit ${money(yearlyPerMonthCents(PRO_PRICE_CENTS.yearly))} / mois · au lieu de 12 × ${money(PRO_PRICE_CENTS.monthly)}`,
      save: `−${yearlySavingPercent(PRO_PRICE_CENTS.yearly, PRO_PRICE_CENTS.monthly)} % par rapport au mensuel`,
      features: paid,
      cta: canBuy ? { label: `Passer à Plus · ${money(PRO_PRICE_CENTS.yearly)} / an`, kind: 'gold', onPress: () => void subscribe('yearly'), busy: busy === 'yearly', testID: 'pro-subscribe-yearly' } : undefined,
    },
    {
      id: 'monthly',
      name: 'Mensuel',
      price: money(PRO_PRICE_CENTS.monthly),
      period: '/ mois',
      note: 'Résiliable à tout moment.',
      features: paid,
      cta: canBuy ? { label: `Passer à Plus · ${money(PRO_PRICE_CENTS.monthly)} / mois`, kind: 'forest', onPress: () => void subscribe('monthly'), busy: busy === 'monthly', testID: 'pro-subscribe' } : undefined,
    },
  ];

  return (
    <PricingGround>
    <Screen back title="4PetsGo Plus" background="transparent" wide={!pro}>
      {back === 'success' ? (
        <Card tone="muted" style={styles.card} testID="pro-welcome">
          <Text variant="title">{pro ? 'Bienvenue dans 4PetsGo Plus' : 'Paiement reçu, activation en cours…'}</Text>
          <Text variant="callout" color="textMuted">
            Votre commission de 0 % s’applique aux missions confirmées à partir de maintenant.
          </Text>
        </Card>
      ) : back === 'cancel' ? (
        <Text variant="callout" color="textMuted" testID="pro-cancelled">
          Paiement annulé : rien n’a été prélevé.
        </Text>
      ) : null}

      {pro ? (
        <>
        <ProDashboard
          sitter={sitter}
          renewal={formatDay(toIsoDay(new Date(sitter.proUntil!)))}
          cancelled={!!state?.cancelAtPeriodEnd}
          demo={!live}
          levelRate={levelRate}
          kept={kept}
          example={example}
          currency={currency}
          statsHref={bp === 'phone' ? '/stats' : '/statistics'}
          manage={canBuy || state?.pro ? { label: live ? 'Gérer mon abonnement' : 'Arrêter Plus (démo)', busy: busy === 'manage', onPress: () => void manage() } : undefined}
        />
        {(canBuy || state?.pro) && !state?.cancelAtPeriodEnd ? (
          <CancelSubscription
            product="plus"
            until={formatDay(toIsoDay(new Date(sitter.proUntil!)))}
            busy={busy === 'cancel'}
            onConfirm={() => void manage('cancel')}
            testID="pro-cancel"
          />
        ) : null}
        </>
      ) : (
        <>
          <View style={styles.head} testID="pro-offer-page">
            <ProBadge />
            <Text variant="displayM" align="center">
              Recevez 100 % de chaque mission
            </Text>
            <Text variant="callout" color="textMuted" align="center">
              Votre niveau reste la réputation gagnée par vos missions : les Paw Points ne s’achètent jamais.
            </Text>
          </View>
          <WithdrawalConsent accepted={consent} onToggle={() => setConsent((v) => !v)} missing={consentMissing} testID="pro-withdrawal" />
          <PricingTable plans={plans} testID="pro-plans" />
          <Text variant="caption" color="textMuted" align="center">
            Sans engagement : résiliable à tout moment, Plus reste actif jusqu’à la fin de la période payée. Paiement sécurisé par Stripe.
          </Text>
          {!live ? (
            <Text variant="caption" color="textMuted" align="center">
              Mode démo : Plus s’active sur cet appareil, sans paiement.
            </Text>
          ) : null}
        </>
      )}

      {error ? (
        <Text variant="callout" color="danger" testID="pro-error">
          {error}
        </Text>
      ) : null}
      {!pro ? (
        <Button label="Voir mes statistiques" variant="ghost" icon="bar-chart-2" onPress={() => router.push(bp === 'phone' ? '/stats' : '/statistics')} />
      ) : null}
    </Screen>
    </PricingGround>
  );
}

type Perk = { id: string; icon: IconName; title: string; body: string; action?: { label: string; onPress: () => void } };

/**
 * Pro subscribed (founder's request, 03/12/2026): what was bought, in plain sight. Every advantage is listed as
 * « Actif » with what it gives and a shortcut to use it; and what Pro does not change (Paw Points, level).
 */
function ProDashboard(p: {
  sitter: SitterProfile;
  renewal: string;
  cancelled: boolean;
  demo: boolean;
  levelRate: number;
  kept: number;
  example: number;
  currency: Currency;
  statsHref: '/stats' | '/statistics';
  manage?: { label: string; busy: boolean; onPress: () => void };
}) {
  const level = levelFor(p.sitter.pawPoints);
  const perks: Perk[] = [
    {
      id: 'commission',
      icon: 'percent',
      title: `Commission de ${pct(PRO_COMMISSION_RATE)}`,
      body:
        p.levelRate > PRO_COMMISSION_RATE
          ? `Au lieu de ${pct(p.levelRate)} au niveau ${level.name} : sur une garde de ${formatMoney(p.example, p.currency)}, ${formatMoney(p.kept, p.currency)} de plus pour vous.`
          : 'Votre niveau vous donne déjà la commission la plus basse : elle reste la même.',
    },
    {
      id: 'stats',
      icon: 'bar-chart-2',
      title: 'Statistiques avancées',
      body: '30 et 90 jours, temps de réponse, prix de votre zone, avis, revenus et conseils.',
      action: { label: 'Ouvrir mes statistiques', onPress: () => router.push(p.statsHref) },
    },
    {
      id: 'agenda',
      icon: 'calendar',
      title: 'Agenda Plus',
      body: 'Plusieurs visites et promenades par jour, jours de repos, pause entre deux gardes et préavis minimum.',
      action: { label: 'Régler mon agenda', onPress: () => router.push('/agenda') },
    },
    {
      id: 'demand',
      icon: 'map-pin',
      title: 'La demande de votre zone',
      body: 'Dans votre agenda, un trait orange sous chaque jour demandé près de chez vous.',
      action: { label: 'Voir la demande', onPress: () => router.push('/agenda') },
    },
    {
      id: 'featured',
      icon: 'trending-up',
      title: 'En avant dans la recherche',
      body: 'Jusqu’à deux places en tête de liste, partagées chaque jour entre les Pet Sitters Plus.',
    },
    {
      id: 'badge',
      icon: 'check-decagram',
      title: 'Badge Plus',
      body: 'Visible par les propriétaires sur votre profil et dans la recherche.',
      action: { label: 'Voir mon profil public', onPress: () => router.push({ pathname: '/sitter/[id]', params: { id: p.sitter.id } }) },
    },
  ];
  return (
    <View style={styles.dash} testID="pro-active">
      <View style={styles.heroCard}>
        <LinearGradient colors={gradients.forest} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.heroRound]} />
        <View style={styles.seal}>
          <Icon name="check-decagram" size={32} color="accent" />
        </View>
        <Text variant="displayS" color="cream">
          Vous êtes 4PetsGo Plus
        </Text>
        <Text variant="callout" color="creamSoft">
          {p.cancelled ? `Abonnement résilié : Plus jusqu’au ${p.renewal}.` : `Prochain renouvellement le ${p.renewal}.`}
        </Text>
        <Text variant="callout" color="cream">
          {`Votre abonnement vous donne ${perks.length} avantages, tous actifs :`}
        </Text>
      </View>
      {p.demo ? (
        <Text variant="caption" color="textMuted">
          Mode démo : Plus sur cet appareil seulement, sans paiement.
        </Text>
      ) : null}

      {perks.map((x) => (
        <Card key={x.id} style={styles.perk} testID={`pro-perk-${x.id}`}>
          <View style={styles.perkHead}>
            <View style={styles.perkIcon}>
              <Icon name={x.icon} size={20} color="accentStrong" />
            </View>
            <Text variant="title" style={styles.flex}>
              {x.title}
            </Text>
            <Badge label="Actif" tone="accent" icon="check" />
          </View>
          <Text variant="callout" color="textMuted">
            {x.body}
          </Text>
          {x.action ? <Button label={x.action.label} size="sm" variant="secondary" icon="chevron-right" onPress={x.action.onPress} testID={`pro-perk-open-${x.id}`} /> : null}
        </Card>
      ))}

      <Card tone="muted" style={styles.perk} testID="pro-not-included">
        <View style={styles.perkHead}>
          <Icon name="info" size={18} color="textMuted" />
          <Text variant="bodyStrong" style={styles.flex}>
            Ce que Plus ne change pas
          </Text>
        </View>
        <Text variant="callout" color="textMuted">
          Vos Paw Points et votre niveau se gagnent uniquement par vos missions : Plus ne les achète pas et ne les augmente pas.
        </Text>
      </Card>

      {p.manage ? <Button label={p.manage.label} variant="secondary" icon="settings" loading={p.manage.busy} onPress={p.manage.onPress} testID="pro-manage" /> : null}
    </View>
  );
}

const styles = themedStyles(() => ({
  dash: { gap: spacing.md },
  heroCard: { padding: spacing.lg, borderRadius: radius.lg, overflow: 'hidden', gap: spacing.xs, ...shadow.forest },
  heroRound: { borderRadius: radius.lg },
  seal: { width: 56, height: 56, borderRadius: radius.pill, backgroundColor: colors.creamGlass, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  perk: { gap: spacing.sm },
  perkHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  perkIcon: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  card: { gap: spacing.md },
  head: { alignItems: 'center', gap: spacing.sm },
}));
