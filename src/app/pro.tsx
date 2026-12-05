import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Badge, Button, Card, EmptyState, Icon, Screen, Tappable, Text, type IconName } from '@/components/ui';
import { ProBadge } from '@/components/pro/ProBadge';
import type { Currency, SitterProfile } from '@/domain/types';
import { levelFor } from '@/features/levels/levels';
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
import { colors, gradients, radius, shadow, spacing } from '@/theme';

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
    const max = back === 'success' ? 6 : 1;
    let tries = max;
    const check = async () => {
      const res = await refreshPro();
      if (!alive) return;
      if (res.ok) setState(res.value);
      await refreshSitters();
      tries -= 1;
      // At most 6 reads, waiting longer each time (2, 4, 8, 16, 30 s) with a little jitter.
      const wait = Math.min(30_000, 2000 * 2 ** (max - tries - 1)) * (0.8 + Math.random() * 0.4);
      if (alive && tries > 0 && !(res.ok && res.value.pro)) setTimeout(check, wait);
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
            Votre commission de 0 % s’applique aux missions confirmées à partir de maintenant.
          </Text>
        </Card>
      ) : back === 'cancel' ? (
        <Text variant="callout" color="textMuted" testID="pro-cancelled">
          Paiement annulé : rien n’a été prélevé.
        </Text>
      ) : null}

      {!pro ? (
        <>
      <View style={styles.hero}>
          <ProBadge />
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
        </>
      ) : null}

      {pro ? (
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
          manage={canBuy || state?.pro ? { label: live ? 'Gérer mon abonnement' : 'Arrêter Pro (démo)', busy, onPress: manage } : undefined}
        />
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
      {!pro ? (
        <Button label="Voir mes statistiques" variant="ghost" icon="bar-chart-2" onPress={() => router.push(bp === 'phone' ? '/stats' : '/statistics')} />
      ) : null}
    </Screen>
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
      title: 'Agenda Pro',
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
      body: 'Jusqu’à deux places en tête de liste, partagées chaque jour entre les Pet Sitters Pro.',
    },
    {
      id: 'badge',
      icon: 'mci:check-decagram',
      title: 'Badge Pro',
      body: 'Visible par les propriétaires sur votre profil et dans la recherche.',
      action: { label: 'Voir mon profil public', onPress: () => router.push({ pathname: '/sitter/[id]', params: { id: p.sitter.id } }) },
    },
  ];
  return (
    <View style={styles.dash} testID="pro-active">
      <View style={styles.heroCard}>
        <LinearGradient colors={gradients.action} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.heroRound]} />
        <View style={styles.seal}>
          <Icon name="mci:check-decagram" size={32} color="accent" />
        </View>
        <Text variant="displayS" color="cream">
          Vous êtes 4PetsGo Pro
        </Text>
        <Text variant="callout" color="creamSoft">
          {p.cancelled ? `Abonnement résilié : Pro jusqu’au ${p.renewal}.` : `Prochain renouvellement le ${p.renewal}.`}
        </Text>
        <Text variant="callout" color="cream">
          {`Votre abonnement vous donne ${perks.length} avantages, tous actifs :`}
        </Text>
      </View>
      {p.demo ? (
        <Text variant="caption" color="textMuted">
          Mode démo : Pro sur cet appareil seulement, sans paiement.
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
            Ce que Pro ne change pas
          </Text>
        </View>
        <Text variant="callout" color="textMuted">
          Vos Paw Points et votre niveau se gagnent uniquement par vos missions : Pro ne les achète pas et ne les augmente pas.
        </Text>
      </Card>

      {p.manage ? <Button label={p.manage.label} variant="secondary" icon="settings" loading={p.manage.busy} onPress={p.manage.onPress} testID="pro-manage" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dash: { gap: spacing.md },
  heroCard: { padding: spacing.lg, borderRadius: radius.lg, overflow: 'hidden', gap: spacing.xs, ...shadow.action },
  heroRound: { borderRadius: radius.lg },
  seal: { width: 56, height: 56, borderRadius: radius.pill, backgroundColor: colors.creamGlass, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  perk: { gap: spacing.sm },
  perkHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  perkIcon: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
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
