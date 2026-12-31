import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, Tappable, Text, type IconName } from '@/components/ui';
import { isClubActive } from '@/features/club/club';
import { offerHome, offerPrices, type OfferPlan, type OfferRole } from '@/features/paywall/offer';
import { getBreed } from '@/features/pets/breeds';
import { currencyFor, formatMoney } from '@/features/pricing/pricing';
import { isProActive } from '@/features/pro/pro';
import { getCity } from '@/features/sitters/cities';
import { useT } from '@/i18n';
import { WithdrawalConsent } from '@/components/subscription/Withdrawal';
import { subscribeClub, subscribePro } from '@/lib/payments';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, radius, shadow, spacing, themedStyles } from '@/theme';

// Canva AI photos, generated for 4PetsGo in the app's palette (assets/images/signup/CREDITS.md).
const PHOTO = { owner: require('@/assets/images/signup/paywall-club.jpg'), sitter: require('@/assets/images/signup/paywall-plus.jpg') };

type Tile = { icon: IconName; value: string; raw?: boolean; label: string };

const TILES: Record<OfferRole, Tile[]> = {
  owner: [
    { icon: 'percent', value: '2 %', raw: true, label: 'de frais au lieu de 10 %' },
    { icon: 'shield', value: '100 %', raw: true, label: 'remboursé jusqu’à 24 h avant' },
    { icon: 'calendar-heart', value: 'Agenda', label: 'de tous les Pet Sitters' },
  ],
  sitter: [
    { icon: 'percent', value: '0 %', raw: true, label: 'prélevé sur vos missions' },
    { icon: 'camera', value: 'Stories', label: 'vues à 30 km autour' },
    { icon: 'bar-chart-2', value: 'Stats', label: 'et demande de votre zone' },
  ],
};

const demoUntil = (days: number) => new Date(Date.now() + days * 86400_000).toISOString();

/**
 * The offer at the end of sign-up (founder's request of 31/12/2026, layout A « Immersif » approved): a large photo with
 * a title about what was just done, three key figures, the yearly plan preselected with its real monthly equivalent,
 * one main action, and « Continuer sans » always visible (also the close button). Real prices only: no invented
 * crossed price, no countdown. Subscribing opens Stripe (web; Apple In-App Purchase on the iPhone comes later: there,
 * with a real account, this screen leads straight home).
 */
export default function OfferScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const role = useAppStore((s) => s.role);
  const owner = useAppStore((s) => s.owner);
  const sitter = useAppStore((s) => s.mySitter);
  const pets = useAppStore((s) => s.pets);
  const uid = useAppStore((s) => s.sync?.uid);
  const live = isSupabaseConfigured && !!uid;
  const [plan, setPlan] = useState<OfferPlan>('yearly');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [consent, setConsent] = useState(false);
  const [consentMissing, setConsentMissing] = useState(false);

  const who: OfferRole | undefined = role === 'owner' && owner ? 'owner' : role === 'sitter' && sitter ? 'sitter' : undefined;
  if (!who) return <Redirect href="/" />;
  const home = offerHome(who);
  const already = who === 'owner' ? isClubActive(owner) : isProActive(sitter?.proUntil);
  if (already || (live && Platform.OS !== 'web')) return <Redirect href={home} />;

  const cityId = who === 'owner' ? owner!.cityId : sitter!.cityId;
  const currency = currencyFor(getCity(cityId).country);
  const money = (cents: number) => formatMoney(cents, currency);
  const prices = offerPrices(who);
  const pet = pets[pets.length - 1];
  const petName = pet?.name || t(getBreed(pet?.breedId ?? '').name);
  const firstName = sitter?.firstName ?? '';

  const title =
    who === 'owner'
      ? pet
        ? t('{0} est inscrit. À vous les vacances l’esprit léger.').replace('{0}', petName)
        : t('Bienvenue. À vous les vacances l’esprit léger.')
      : firstName
        ? t('Votre profil est prêt, {0}. Faites-vous remarquer.').replace('{0}', firstName)
        : t('Votre profil est prêt. Faites-vous remarquer.');
  const subtitle = who === 'owner' ? 'Moins de frais, zéro risque si vos plans changent.' : 'Montrez votre travail aux propriétaires près de chez vous.';
  const skip = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace(home);
  };

  const subscribe = async () => {
    setError(undefined);
    if (!consent) {
      setConsentMissing(true);
      return;
    }
    if (!live) {
      // Demo and E2E (no Supabase project): a member on this device only, then home.
      if (who === 'owner') useAppStore.getState().setClubDemo(true);
      else useAppStore.setState({ mySitter: { ...sitter!, proUntil: demoUntil(plan === 'yearly' ? 365 : 30) } });
      skip();
      return;
    }
    setBusy(true);
    const res = who === 'owner' ? await subscribeClub(plan) : await subscribePro(plan);
    setBusy(false);
    if (!res.ok) setError(res.error);
  };

  const heroHeight = Math.max(320, Math.round(height * 0.5));
  const priceLine =
    plan === 'yearly'
      ? t('{0} pour un an · résiliable à tout moment').replace('{0}', money(prices.yearly))
      : t('{0} par mois · résiliable à tout moment').replace('{0}', money(prices.monthly));

  return (
    <View style={styles.root} testID="offer-screen">
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + spacing.lg }]} bounces>
        <View style={[styles.hero, { height: heroHeight }]}>
          <Image source={PHOTO[who]} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityIgnoresInvertColors />
          <LinearGradient colors={gradients.offerShade} locations={[0.3, 0.7, 1]} style={StyleSheet.absoluteFill} />
          <View style={styles.over}>
            <View style={styles.tag}>
              <Icon name={who === 'owner' ? 'crown' : 'star'} size={15} color={colors.onGold} />
              <Text variant="badge" raw style={styles.tagText}>
                {who === 'owner' ? 'OWNER CLUB' : '4PETSGO PLUS'}
              </Text>
            </View>
            <Text variant="displayL" color="textInverse" raw style={styles.title} accessibilityRole="header" testID="offer-title">
              {title}
            </Text>
            <Text variant="callout" color="textInverse" style={styles.subtitle}>
              {subtitle}
            </Text>
          </View>
        </View>

        <View style={styles.tiles}>
          {TILES[who].map((tile) => (
            <View key={tile.label} style={styles.tile}>
              <View style={styles.tileIcon}>
                <Icon name={tile.icon} size={18} color={colors.actionText} />
              </View>
              <Text variant="title" color="primary" raw={tile.raw} align="center" numberOfLines={1} adjustsFontSizeToFit>
                {tile.value}
              </Text>
              <Text variant="caption" color="textMuted" align="center">
                {tile.label}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.foot}>
          <View style={styles.plans} accessibilityRole="radiogroup">
            {(['yearly', 'monthly'] as const).map((p) => {
              const on = plan === p;
              return (
                <Tappable
                  key={p}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on, checked: on }}
                  accessibilityLabel={p === 'yearly' ? 'Annuel' : 'Mensuel'}
                  onPress={() => setPlan(p)}
                  style={[styles.plan, on && styles.planOn]}
                  testID={`offer-plan-${p}`}>
                  {p === 'yearly' && prices.savingPercent > 0 ? (
                    <View style={styles.flag}>
                      <Text variant="badge" color="textInverse" raw>{`−${prices.savingPercent} %`}</Text>
                    </View>
                  ) : null}
                  <View style={[styles.dot, on && styles.dotOn]} />
                  <Text variant="label" color="textMuted">
                    {p === 'yearly' ? 'Annuel' : 'Mensuel'}
                  </Text>
                  <Text variant="displayM" raw style={styles.planPrice}>
                    {money(p === 'yearly' ? prices.yearly : prices.monthly)}
                  </Text>
                  <Text variant="caption" color="textMuted" raw>
                    {p === 'yearly' ? t('soit {0} / mois').replace('{0}', money(prices.yearlyPerMonth)) : t('par mois')}
                  </Text>
                </Tappable>
              );
            })}
          </View>
          <WithdrawalConsent accepted={consent} onToggle={() => setConsent((v) => !v)} missing={consentMissing} testID="offer-withdrawal" />
          <Button
            label={who === 'owner' ? 'Rejoindre l’Owner Club' : 'Passer à 4PetsGo Plus'}
            onPress={subscribe}
            loading={busy}
            testID="offer-subscribe"
          />
          <Text variant="caption" color="textMuted" align="center" raw style={styles.priceLine}>
            {priceLine}
          </Text>
          <View style={styles.trust}>
            <Icon name="lock" size={14} color={colors.textMuted} />
            <Text variant="caption" color="textMuted">
              Paiement sécurisé par Stripe
            </Text>
          </View>
          {error ? (
            <Text variant="callout" color="danger" align="center" raw>
              {error}
            </Text>
          ) : null}
          <Tappable accessibilityRole="button" onPress={skip} style={styles.skip} testID="offer-skip">
            <Text variant="bodyStrong" color="primary">
              {who === 'owner' ? 'Continuer sans le Club' : 'Continuer sans Plus'}
            </Text>
          </Tappable>
        </View>
      </ScrollView>
      <Tappable
        accessibilityRole="button"
        accessibilityLabel={who === 'owner' ? 'Continuer sans le Club' : 'Continuer sans Plus'}
        onPress={skip}
        style={[styles.close, { top: insets.top + spacing.sm }]}
        testID="offer-close">
        <Icon name="x" size={18} color={colors.textInverse} />
      </Tappable>
    </View>
  );
}

const styles = themedStyles(() => ({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1 },
  hero: { width: '100%', justifyContent: 'flex-end' },
  over: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl },
  tag: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, backgroundColor: colors.goldLight, borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 5 },
  tagText: { color: colors.onGold, fontWeight: '800', letterSpacing: 0.3 },
  title: { fontSize: 28, lineHeight: 32, marginTop: spacing.sm },
  subtitle: { marginTop: spacing.xs, opacity: 0.92 },
  tiles: { flexDirection: 'row', gap: 9, paddingHorizontal: spacing.xl, marginTop: -spacing.md },
  tile: { flex: 1, alignItems: 'center', gap: 2, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, paddingVertical: spacing.md, paddingHorizontal: spacing.sm, ...shadow.card },
  tileIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.actionSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  foot: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: spacing.xl, paddingTop: spacing.xl, gap: spacing.sm },
  plans: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xs },
  plan: { flex: 1, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1.5, borderRadius: radius.lg, padding: spacing.md },
  planOn: { borderColor: colors.action, borderWidth: 2, backgroundColor: colors.actionSoft },
  planPrice: { marginTop: 2 },
  flag: { position: 'absolute', top: -10, right: 10, backgroundColor: colors.action, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 2 },
  dot: { position: 'absolute', bottom: spacing.md, right: spacing.md, width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: colors.border },
  dotOn: { borderWidth: 6, borderColor: colors.action },
  priceLine: { marginTop: 2 },
  trust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  skip: { alignSelf: 'center', paddingVertical: spacing.sm, paddingHorizontal: spacing.lg },
  close: { position: 'absolute', right: spacing.lg, width: 36, height: 36, borderRadius: 18, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center' },
}));
