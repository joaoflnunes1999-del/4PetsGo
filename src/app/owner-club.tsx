import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Badge, Button, Card, EmptyState, Icon, Screen, Text, type IconName } from '@/components/ui';
import { CLUB_PRICE_CENTS, clubSavingCents, clubSavingsTotal, isClubActive } from '@/features/club/club';
import { currencyFor, formatMoney } from '@/features/pricing/pricing';
import { getCity } from '@/features/sitters/cities';
import { formatDay, toIsoDay } from '@/lib/dates';
import { openClubPortal, refreshClub, subscribeClub, type ClubState } from '@/lib/payments';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { refreshSitters } from '@/store/accountSync';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, radius, shadow, spacing } from '@/theme';

type Perk = { id: string; icon: IconName; title: string; body: string; action?: { label: string; onPress: () => void } };

/**
 * Owner Club (founder's decisions of 03/12/2026): the Owners' yearly subscription, 49,90 € or CHF 49.90, paid on
 * Stripe (web; Apple In-App Purchase on the iPhone comes later). The server decides who is a member from Stripe's
 * events; this screen only opens Stripe and reads the result. Once a member, it shows what was bought.
 */
export default function OwnerClubScreen() {
  const bp = useBreakpoint();
  const { club: back } = useLocalSearchParams<{ club?: string }>();
  const role = useAppStore((s) => s.role);
  const owner = useAppStore((s) => s.owner);
  const uid = useAppStore((s) => s.sync?.uid);
  const live = isSupabaseConfigured && !!uid;
  const canBuy = Platform.OS === 'web' || !live;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [state, setState] = useState<ClubState>();
  const member = isClubActive(owner);

  // Stripe's answer reaches the server by webhook: back from Checkout, ask a few times until the Club shows.
  useEffect(() => {
    if (!live || role === 'sitter') return;
    let alive = true;
    const max = back === 'success' ? 6 : 1;
    let tries = max;
    const check = async () => {
      const res = await refreshClub();
      if (!alive) return;
      if (res.ok) setState(res.value);
      await refreshSitters();
      tries -= 1;
      const wait = Math.min(30_000, 2000 * 2 ** (max - tries - 1)) * (0.8 + Math.random() * 0.4);
      if (alive && tries > 0 && !(res.ok && res.value.club)) setTimeout(check, wait);
    };
    void check();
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
  // A year of stays that pays for the Club with room to spare (1 500 € → 60 € saved, the Club costs 49,90 €).
  const example = 150000;
  const alertsHref = bp === 'phone' ? '/my-alerts' : '/alerts';
  const savingsHref = bp === 'phone' ? '/my-savings' : '/savings';

  const join = async () => {
    setError(undefined);
    if (!live) {
      // Demo and E2E (no Supabase project): a member for a year on this device only.
      useAppStore.getState().setClubDemo(true);
      return;
    }
    setBusy(true);
    const res = await subscribeClub();
    setBusy(false);
    if (!res.ok) setError(res.error);
    else if (res.value === 'returned') void refreshSitters();
  };

  const manage = async () => {
    setError(undefined);
    if (!live) {
      useAppStore.getState().setClubDemo(false);
      return;
    }
    setBusy(true);
    const res = await openClubPortal();
    setBusy(false);
    if (!res.ok) setError(res.error);
  };

  const perks: Perk[] = [
    {
      id: 'fees',
      icon: 'percent',
      title: '5 fois moins de frais',
      body: `Vos frais de service passent de 5 % à 1 % sur chaque mission. Pour ${formatMoney(example, currency)} de gardes dans l’année, vous économisez ${formatMoney(clubSavingsTotal([example]), currency)} : plus que le prix du Club.`,
      action: member ? { label: 'Voir mes économies', onPress: () => router.push(savingsHref) } : undefined,
    },
    {
      id: 'refund',
      icon: 'rotate-ccw',
      title: 'Frais remboursés si vous annulez',
      body: 'Vos frais de service vous sont rendus en cas d’annulation, en plus du remboursement prévu par les conditions.',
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
      body: 'Prévenu quand un Pet Sitter favori libère des jours, ou quand un Pet Sitter Pro s’installe près de chez vous.',
      action: member ? { label: 'Ouvrir mes alertes', onPress: () => router.push(alertsHref) } : undefined,
    },
    {
      id: 'crown',
      icon: 'mci:crown',
      title: 'La couronne sur votre profil',
      body: 'Visible par les Pet Sitters sur votre photo et vos demandes.',
      action: member ? { label: 'Voir mon profil', onPress: () => router.push('/profile') } : undefined,
    },
  ];

  return (
    <Screen back title="Owner Club">
      {back === 'success' ? (
        <Card tone="muted" style={styles.card} testID="club-welcome">
          <Text variant="title">{member ? 'Bienvenue dans l’Owner Club' : 'Paiement reçu, activation en cours…'}</Text>
          <Text variant="callout" color="textMuted">
            Vos frais de service passent à 1 % pour les missions payées à partir de maintenant.
          </Text>
        </Card>
      ) : back === 'cancel' ? (
        <Text variant="callout" color="textMuted" testID="club-cancelled">
          Paiement annulé : rien n’a été prélevé.
        </Text>
      ) : null}

      <View style={styles.heroCard} testID={member ? 'club-active' : 'club-offer-page'}>
        <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.heroRound]} />
        <View style={styles.seal}>
          <Icon name="mci:crown" size={30} color="accentStrong" />
        </View>
        <Text variant="displayS">{member ? 'Vous êtes membre de l’Owner Club' : 'Owner Club'}</Text>
        {member && owner.clubUntil ? (
          <Text variant="callout" testID="club-renewal">
            {state?.cancelAtPeriodEnd
              ? `Abonnement résilié : membre jusqu’au ${formatDay(toIsoDay(new Date(owner.clubUntil)))}.`
              : `Prochain renouvellement le ${formatDay(toIsoDay(new Date(owner.clubUntil)))}.`}
          </Text>
        ) : (
          <Text variant="callout">Vos gardes à moindres frais, et en priorité.</Text>
        )}
      </View>
      {member && !live ? (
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
            {member ? <Badge label="Actif" tone="accent" icon="check" /> : null}
          </View>
          <Text variant="callout" color="textMuted">
            {x.body}
          </Text>
          {x.action ? <Button label={x.action.label} size="sm" variant="secondary" icon="chevron-right" onPress={x.action.onPress} testID={`club-perk-open-${x.id}`} /> : null}
        </Card>
      ))}

      {member ? (
        canBuy || state?.club ? (
          <Button label={live ? 'Gérer mon abonnement' : 'Quitter l’Owner Club (démo)'} variant="secondary" icon="settings" loading={busy} onPress={manage} testID="club-manage" />
        ) : null
      ) : canBuy ? (
        <Card style={styles.card} testID="club-plan">
          <View style={styles.priceRow}>
            <View style={styles.flex}>
              <Text variant="bodyStrong">Annuel</Text>
              <Text variant="caption" color="textMuted">
                {`Rentabilisé dès ${formatMoney(Math.ceil(CLUB_PRICE_CENTS / clubSavingCents(10000)) * 10000, currency)} de gardes dans l’année.`}
              </Text>
            </View>
            <Text variant="title" raw>
              {formatMoney(CLUB_PRICE_CENTS, currency)}
            </Text>
            <Text variant="caption" color="textMuted">
              / an
            </Text>
          </View>
          <Button label={`Rejoindre l’Owner Club · ${formatMoney(CLUB_PRICE_CENTS, currency)} / an`} icon="mci:crown" loading={busy} onPress={join} testID="club-join" />
          <Text variant="caption" color="textMuted">
            Sans engagement : résiliable à tout moment, le Club reste actif jusqu’à la fin de l’année payée. Paiement sécurisé par Stripe.
          </Text>
          {!live ? (
            <Text variant="caption" color="textMuted">
              Mode démo : le Club s’active sur cet appareil, sans paiement.
            </Text>
          ) : null}
        </Card>
      ) : null}

      {error ? (
        <Text variant="callout" color="danger" testID="club-error">
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  heroCard: { padding: spacing.lg, borderRadius: radius.lg, overflow: 'hidden', gap: spacing.xs, ...shadow.card },
  heroRound: { borderRadius: radius.lg },
  seal: { width: 56, height: 56, borderRadius: radius.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  perk: { gap: spacing.sm },
  perkHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  perkIcon: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
