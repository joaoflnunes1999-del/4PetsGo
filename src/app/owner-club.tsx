import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { PricingGround, PricingTable, type PlanCard, type PlanFeature } from '@/components/pricing/PricingTable';
import { Badge, Button, Card, EmptyState, Icon, Screen, Text, type IconName } from '@/components/ui';
import { CLUB_NEXT_YEARLY_CENTS, CLUB_PRICE_CENTS, isClubActive } from '@/features/club/club';
import { twelveMonthsCents, yearlyPerMonthCents, yearlySavingPercent } from '@/features/pricing/plans';
import { currencyFor, formatMoney } from '@/features/pricing/pricing';
import { getCity } from '@/features/sitters/cities';
import { CancelSubscription, WithdrawalConsent } from '@/components/subscription/Withdrawal';
import { formatDay, toIsoDay } from '@/lib/dates';
import { openClubPortal, refreshClub, subscribeClub, type ClubState } from '@/lib/payments';
import { isSupabaseConfigured } from '@/lib/supabase';
import { refreshSitters } from '@/store/accountSync';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, radius, shadow, spacing, themedStyles } from '@/theme';

type Perk = { id: string; icon: IconName; title: string; body: string; action?: { label: string; onPress: () => void } };

/**
 * Owner Club (founder's decisions of 03/12/2026 and 17/12/2026): the Owners' subscription, yearly 49,90 (launch
 * price) or monthly 9,90 (€ or CHF), paid on Stripe (web; Apple In-App Purchase on the iPhone comes later). Before
 * joining, a pricing table (Gratuit · Annuel · Mensuel); the server decides who is a member from Stripe's events and
 * this screen only opens Stripe and reads the result. Once a member, it shows what was bought.
 */
export default function OwnerClubScreen() {
  const { club: back } = useLocalSearchParams<{ club?: string }>();
  const role = useAppStore((s) => s.role);
  const owner = useAppStore((s) => s.owner);
  const uid = useAppStore((s) => s.sync?.uid);
  const live = isSupabaseConfigured && !!uid;
  const canBuy = Platform.OS === 'web' || !live;
  const [busy, setBusy] = useState<'monthly' | 'yearly' | 'manage' | 'cancel'>();
  const [consent, setConsent] = useState(false);
  const [consentMissing, setConsentMissing] = useState(false);
  const [error, setError] = useState<string>();
  const [state, setState] = useState<ClubState>();
  const member = isClubActive(owner);

  // Read once when the screen opens (and back from Checkout): `refreshClub` asks Stripe itself and writes the
  // subscription on the server, so the answer does not wait for the webhook and nothing is asked again on a timer.
  useEffect(() => {
    if (!live || role === 'sitter') return;
    let alive = true;
    void refreshClub().then(async (res) => {
      if (!alive) return;
      if (res.ok) setState(res.value);
      else setError(res.error);
      await refreshSitters();
    });
    return () => {
      alive = false;
    };
  }, [live, role, back]);

  if (role === 'sitter' || !owner) {
    return (
      <Screen back title="Owner Club">
        <EmptyState icon="award" title="Owner Club" body="L’Owner Club est réservé aux propriétaires d’animaux." />
      </Screen>
    );
  }

  const currency = currencyFor(getCity(owner.cityId).country);
  const alertsHref = '/my-alerts';
  const plannerHref = '/my-planner';
  const savingsHref = '/my-savings';

  const join = async (plan: 'monthly' | 'yearly') => {
    setError(undefined);
    if (!consent) {
      setConsentMissing(true);
      return;
    }
    if (!live) {
      // Demo and E2E (no Supabase project): a member for a year on this device only.
      useAppStore.getState().setClubDemo(true);
      return;
    }
    setBusy(plan);
    const res = await subscribeClub(plan);
    setBusy(undefined);
    if (!res.ok) setError(res.error);
    else if (res.value === 'returned') void refreshSitters();
  };

  const manage = async (flow?: 'cancel') => {
    setError(undefined);
    if (!live) {
      useAppStore.getState().setClubDemo(false);
      return;
    }
    setBusy(flow ?? 'manage');
    const res = await openClubPortal(flow);
    setBusy(undefined);
    if (!res.ok) setError(res.error);
  };

  const perks: Perk[] = [
    {
      id: 'planner',
      icon: 'calendar-heart',
      title: 'L’agenda de tous les Pet Sitters',
      body: 'Avant de réserver vos vacances, voyez quand les Pet Sitters près de chez vous sont libres et trouvez la période qui « matche ».',
      action: { label: 'Planifier mes vacances', onPress: () => router.push(plannerHref) },
    },
    {
      id: 'fees',
      icon: 'percent',
      title: '5 fois moins de frais',
      body: 'Sur chaque mission, vos frais de service passent de 10 % à seulement 2 % : vous payez 5 fois moins.',
      action: { label: 'Voir mes économies', onPress: () => router.push(savingsHref) },
    },
    {
      id: 'refund',
      icon: 'rotate-ccw',
      title: 'Annulation remboursée à 100 %',
      body: 'Jusqu’à 24 h avant le début de la mission, le prix du service vous est remboursé à 100 %. Moins de 24 h avant : 25 %.',
    },
    {
      id: 'priority',
      icon: 'zap',
      title: 'Demandes prioritaires',
      body: 'Vos demandes arrivent en tête de la liste des Pet Sitters, avec la couronne.',
    },
    {
      id: 'alerts',
      icon: 'bell',
      title: 'Alertes de disponibilité',
      body: 'Prévenu quand un Pet Sitter favori libère des jours, ou quand un Pet Sitter Plus s’installe près de chez vous.',
      action: { label: 'Ouvrir mes alertes', onPress: () => router.push(alertsHref) },
    },
    {
      id: 'crown',
      icon: 'crown',
      title: 'La couronne sur votre profil',
      body: 'Visible par les Pet Sitters sur votre photo et vos demandes.',
      action: { label: 'Voir mon profil', onPress: () => router.push('/profile') },
    },
  ];

  const money = (cents: number) => formatMoney(cents, currency);
  const paid: PlanFeature[] = [
    { ok: true, text: 'Réserver un Pet Sitter' },
    { ok: true, text: 'Frais de service 2 % (5 fois moins)' },
    { ok: true, text: 'Annulation remboursée à 100 % jusqu’à 24 h' },
    { ok: true, text: 'L’agenda de tous les Pet Sitters' },
    { ok: true, text: 'Demandes prioritaires' },
    { ok: true, text: 'Alertes de disponibilité' },
    { ok: true, text: 'La couronne' },
  ];
  const free: PlanFeature[] = [
    { ok: true, text: 'Réserver un Pet Sitter' },
    { ok: true, text: 'Frais de service 10 %' },
    { ok: false, text: 'Frais de service 2 %' },
    { ok: false, text: 'Annulation remboursée à 100 %' },
    ...paid.slice(3).map((f) => ({ ...f, ok: false })),
  ];
  const plans: PlanCard[] = [
    { id: 'free', name: 'Gratuit', price: money(0), note: 'Pour toujours', features: free, cta: { label: 'Votre plan actuel', kind: 'glass', testID: 'club-plan-free' } },
    {
      id: 'yearly',
      name: 'Annuel',
      hot: true,
      price: money(CLUB_PRICE_CENTS.yearly),
      period: '/ an',
      was: money(twelveMonthsCents(CLUB_PRICE_CENTS.monthly)),
      launch: `Prix de lancement · bientôt ${money(CLUB_NEXT_YEARLY_CENTS)}`,
      note: `soit ${money(yearlyPerMonthCents(CLUB_PRICE_CENTS.yearly))} / mois · au lieu de 12 × ${money(CLUB_PRICE_CENTS.monthly)}`,
      save: `−${yearlySavingPercent(CLUB_PRICE_CENTS.yearly, CLUB_PRICE_CENTS.monthly)} % par rapport au mensuel`,
      features: paid,
      cta: canBuy ? { label: `Rejoindre · ${money(CLUB_PRICE_CENTS.yearly)} / an`, kind: 'gold', onPress: () => void join('yearly'), busy: busy === 'yearly', testID: 'club-join' } : undefined,
    },
    {
      id: 'monthly',
      name: 'Mensuel',
      price: money(CLUB_PRICE_CENTS.monthly),
      period: '/ mois',
      note: 'Résiliable à tout moment.',
      features: paid,
      cta: canBuy ? { label: `Rejoindre · ${money(CLUB_PRICE_CENTS.monthly)} / mois`, kind: 'forest', onPress: () => void join('monthly'), busy: busy === 'monthly', testID: 'club-join-monthly' } : undefined,
    },
  ];

  return (
    <PricingGround>
    <Screen back title="Owner Club" background="transparent" wide={!member}>
      {back === 'success' ? (
        <Card tone="muted" style={styles.card} testID="club-welcome">
          <Text variant="title">{member ? 'Bienvenue dans l’Owner Club' : 'Paiement reçu, activation en cours…'}</Text>
          <Text variant="callout" color="textMuted">
            Vos frais de service passent à 2 % pour les missions payées à partir de maintenant.
          </Text>
        </Card>
      ) : back === 'cancel' ? (
        <Text variant="callout" color="textMuted" testID="club-cancelled">
          Paiement annulé : rien n’a été prélevé.
        </Text>
      ) : null}

      {member ? (
        <>
          <View style={styles.heroCard} testID="club-active">
            <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.heroRound]} />
            <View style={styles.seal}>
              <Icon name="crown" size={30} color="onGold" />
            </View>
            <Text variant="displayS" color="onAccent">Vous êtes membre de l’Owner Club</Text>
            {owner.clubUntil ? (
              <Text variant="callout" color="onAccent" testID="club-renewal">
                {state?.cancelAtPeriodEnd
                  ? `Abonnement résilié : membre jusqu’au ${formatDay(toIsoDay(new Date(owner.clubUntil)))}.`
                  : `Prochain renouvellement le ${formatDay(toIsoDay(new Date(owner.clubUntil)))}.`}
              </Text>
            ) : null}
          </View>
          {!live ? (
            <Text variant="caption" color="textMuted">
              Mode démo : membre sur cet appareil seulement, sans paiement.
            </Text>
          ) : null}

          {perks.map((x) => (
            <Card key={x.id} style={styles.perk} testID={`club-perk-${x.id}`}>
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
              {x.action ? <Button label={x.action.label} size="sm" variant="secondary" icon="chevron-right" onPress={x.action.onPress} testID={`club-perk-open-${x.id}`} /> : null}
            </Card>
          ))}

          {canBuy || state?.club ? (
            <Button label={live ? 'Gérer mon abonnement' : 'Quitter l’Owner Club (démo)'} variant="secondary" icon="settings" loading={busy === 'manage'} onPress={() => void manage()} testID="club-manage" />
          ) : null}
          {(canBuy || state?.club) && !state?.cancelAtPeriodEnd ? (
            <CancelSubscription
              product="club"
              until={owner.clubUntil ? formatDay(toIsoDay(new Date(owner.clubUntil))) : undefined}
              busy={busy === 'cancel'}
              onConfirm={() => void manage('cancel')}
              testID="club-cancel"
            />
          ) : null}
        </>
      ) : (
        <>
          <View style={styles.head} testID="club-offer-page">
            <View style={styles.seal}>
              <Icon name="crown" size={30} color="onGold" />
            </View>
            <Text variant="displayM" align="center">
              Owner Club
            </Text>
            <Text variant="callout" color="textMuted" align="center">
              Vos gardes à moindres frais, et en priorité.
            </Text>
          </View>
          <WithdrawalConsent accepted={consent} onToggle={() => setConsent((v) => !v)} missing={consentMissing} testID="club-withdrawal" />
          <PricingTable plans={plans} testID="club-plan" />
          <Text variant="caption" color="textMuted" align="center">
            Sans engagement : résiliable à tout moment, le Club reste actif jusqu’à la fin de la période payée. Paiement sécurisé par Stripe.
          </Text>
          {!live ? (
            <Text variant="caption" color="textMuted" align="center">
              Mode démo : le Club s’active sur cet appareil, sans paiement.
            </Text>
          ) : null}
        </>
      )}

      {error ? (
        <Text variant="callout" color="danger" testID="club-error">
          {error}
        </Text>
      ) : null}
    </Screen>
    </PricingGround>
  );
}

const styles = themedStyles(() => ({
  card: { gap: spacing.md },
  heroCard: { padding: spacing.lg, borderRadius: radius.lg, overflow: 'hidden', gap: spacing.xs, ...shadow.card },
  heroRound: { borderRadius: radius.lg },
  seal: { width: 56, height: 56, borderRadius: radius.pill, backgroundColor: colors.goldSeal, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  perk: { gap: spacing.sm },
  perkHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  perkIcon: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  head: { alignItems: 'center', gap: spacing.xs },
  flex: { flex: 1 },
}));
