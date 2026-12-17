import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { Icon, Tappable, Text } from '@/components/ui';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { colors, concentricRadius, gradients, radius, shadow, spacing } from '@/theme';

export type PlanFeature = { ok: boolean; text: string };
export type PlanCard = {
  id: 'free' | 'yearly' | 'monthly';
  name: string;
  /** Big price, already formatted (« 79,00 € »), and its period (« / an »). */
  price: string;
  period?: string;
  /** Crossed real reference (12 × the monthly price), shown above the price. */
  was?: string;
  /** « Prix de lancement · bientôt … ». */
  launch?: string;
  /** Under the price: « soit … / mois · au lieu de 12 × … » or « Résiliable à tout moment ». */
  note: string;
  /** Dark pill: « −33 % par rapport au mensuel ». */
  save?: string;
  features: PlanFeature[];
  /** Without `onPress` the label is a plain tag (« Votre plan actuel »), never a button that does nothing. */
  cta?: { label: string; kind: 'gold' | 'forest' | 'glass'; onPress?: () => void; busy?: boolean; testID: string };
  hot?: boolean;
};

const CARD_RADIUS = radius.xl;
const CARD_PADDING = spacing.lg;
const BUTTON_RADIUS = concentricRadius(CARD_RADIUS, CARD_PADDING);
// The web draws real frosted glass; iOS shows the same translucent white over the ground (no blur on a view).
const frost = Platform.OS === 'web' ? ({ backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)' } as object) : null;

/**
 * Pricing table of 4PetsGo Pro and the Owner Club (founder's request of 17/12/2026, approved mock-up): Gratuit ·
 * Annuel (highlighted, « Le plus choisi ») · Mensuel, in frosted glass cards side by side; stacked on a phone with
 * the highlighted plan first. The saving is shown in percent against twelve real months of the monthly plan.
 */
export function PricingTable({ plans, testID }: { plans: PlanCard[]; testID?: string }) {
  const phone = useBreakpoint() === 'phone';
  const ordered = phone ? [...plans].sort((a, b) => Number(!!b.hot) - Number(!!a.hot)) : plans;
  return (
    <View style={[styles.grid, phone ? styles.column : styles.row]} testID={testID}>
      {ordered.map((p) => (
        <Plan key={p.id} plan={p} phone={phone} />
      ))}
    </View>
  );
}

/** The leaf → cream ground the glass needs, behind a whole screen. */
export function PricingGround({ children }: { children: ReactNode }) {
  return (
    <View style={styles.ground}>
      <LinearGradient colors={gradients.pricingGround} locations={gradients.pricingGroundStops} style={StyleSheet.absoluteFill} />
      {children}
    </View>
  );
}

function Plan({ plan: p, phone }: { plan: PlanCard; phone: boolean }) {
  return (
    <View style={[styles.card, frost, p.hot ? styles.hot : null, phone ? null : styles.cardWide]} testID={`plan-${p.id}`}>
      {p.hot ? (
        <View style={styles.tagWrap} pointerEvents="none">
          <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.tag}>
            <Text variant="label" color="primaryPressed">
              Le plus choisi
            </Text>
          </LinearGradient>
        </View>
      ) : null}
      <Text variant="title" align="center" color={p.hot ? 'accentStrong' : 'text'}>
        {p.name}
      </Text>
      {p.launch ? (
        <View style={styles.launch}>
          <Text variant="label" color="primaryPressed">
            {p.launch}
          </Text>
        </View>
      ) : null}
      {p.was ? (
        <Text variant="bodyStrong" align="center" raw style={styles.was} accessibilityLabel={p.was}>
          {p.was}
        </Text>
      ) : !phone ? (
        <Text variant="bodyStrong" style={styles.ghost} raw>
          {' '}
        </Text>
      ) : null}
      <View style={styles.priceRow}>
        <Text variant="displayL" raw>
          {p.price}
        </Text>
        {p.period ? (
          <Text variant="callout" color="textMuted">
            {p.period}
          </Text>
        ) : null}
      </View>
      <Text variant="caption" color="textMuted" align="center">
        {p.note}
      </Text>
      {p.save ? (
        <View style={styles.save}>
          <Text variant="label" color="pricingSaveText">
            {p.save}
          </Text>
        </View>
      ) : null}
      <View style={styles.rule} />
      <View style={styles.features}>
        {p.features.map((f) => (
          <View key={f.text} style={styles.feature}>
            <Icon name={f.ok ? 'check' : 'x'} size={16} color={f.ok ? 'primary' : 'textSubtle'} />
            <Text variant="callout" color={f.ok ? 'text' : 'textSubtle'} style={styles.flex}>
              {f.text}
            </Text>
          </View>
        ))}
      </View>
      {p.cta ? <PlanButton {...p.cta} /> : null}
    </View>
  );
}

function PlanButton({ label, kind, onPress, busy, testID }: NonNullable<PlanCard['cta']>) {
  const fg = kind === 'forest' ? 'cream' : 'primaryPressed';
  const content = busy ? <ActivityIndicator color={colors[fg]} /> : <Text variant="button" color={fg} align="center">{label}</Text>;
  if (!onPress) {
    return (
      <View style={[styles.button, styles.glassButton]} testID={testID}>
        {content}
      </View>
    );
  }
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityState={{ busy: !!busy }}
      disabled={busy}
      onPress={onPress}
      testID={testID}
      style={[styles.button, kind === 'glass' ? styles.glassButton : null, kind === 'forest' ? styles.forestButton : null]}>
      {kind === 'gold' ? <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[StyleSheet.absoluteFill, styles.buttonFill]} /> : null}
      {content}
    </Tappable>
  );
}

const styles = StyleSheet.create({
  ground: { flex: 1, backgroundColor: colors.background },
  grid: { gap: spacing.lg, paddingTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  column: { flexDirection: 'column', alignItems: 'stretch', gap: spacing.xl },
  card: {
    borderRadius: CARD_RADIUS,
    padding: CARD_PADDING,
    gap: spacing.xs,
    backgroundColor: colors.pricingGlass,
    borderWidth: 1,
    borderColor: colors.pricingGlassBorder,
    ...shadow.card,
  },
  cardWide: { flex: 1, maxWidth: 320 },
  hot: { backgroundColor: colors.pricingHot, borderColor: colors.pricingHotBorder, borderWidth: 1.5, paddingVertical: CARD_PADDING + spacing.sm, ...shadow.floating },
  tagWrap: { position: 'absolute', top: -14, left: 0, right: 0, alignItems: 'center' },
  tag: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  launch: {
    alignSelf: 'center',
    marginTop: spacing.xs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    backgroundColor: colors.pricingLaunch,
    borderWidth: 1,
    borderColor: colors.pricingLaunchBorder,
  },
  was: { marginTop: spacing.xs, color: colors.pricingWas, textDecorationLine: 'line-through', textDecorationColor: colors.danger },
  ghost: { marginTop: spacing.xs, opacity: 0 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: spacing.xs },
  save: { alignSelf: 'center', marginTop: spacing.xs, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: colors.pricingSave },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.pricingGlassButtonBorder, marginVertical: spacing.sm },
  features: { gap: spacing.sm, marginBottom: spacing.md },
  feature: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  flex: { flex: 1 },
  button: { minHeight: 50, borderRadius: BUTTON_RADIUS, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, overflow: 'hidden' },
  buttonFill: { borderRadius: BUTTON_RADIUS },
  forestButton: { backgroundColor: colors.actionPressed },
  glassButton: { backgroundColor: colors.pricingGlassButton, borderWidth: 1, borderColor: colors.pricingGlassButtonBorder },
});
