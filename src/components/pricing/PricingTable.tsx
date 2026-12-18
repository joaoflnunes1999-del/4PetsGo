import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';

import { Icon, Tappable, Text } from '@/components/ui';
import { deckPose, deckStretch, deckTarget } from '@/features/pricing/deck';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { colors, concentricRadius, gradients, radius, shadow, spacing, themedStyles } from '@/theme';

export type PlanFeature = { ok: boolean; text: string };
export type PlanCard = {
  id: 'free' | 'yearly' | 'monthly';
  name: string;
  /** Big price, already formatted (« 49,90 € »), and its period (« / an »). */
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
 * Annuel (highlighted, « Le plus choisi ») · Mensuel, in frosted glass cards side by side. On a phone, a deck in
 * depth (founder's request of 17/12/2026): the highlighted plan in front, the two others turned behind it on each
 * side; a swipe, a tap on a card behind or on its name below turns the deck. The saving is shown in percent against
 * twelve real months of the monthly plan.
 */
export function PricingTable({ plans, testID }: { plans: PlanCard[]; testID?: string }) {
  const phone = useBreakpoint() === 'phone';
  if (phone) return <PlanDeck plans={plans} testID={testID} />;
  return (
    <View style={[styles.grid, styles.row]} testID={testID}>
      {plans.map((p) => (
        <Plan key={p.id} plan={p} phone={false} />
      ))}
    </View>
  );
}

const DECK_SPRING = { damping: 18, stiffness: 160, mass: 0.9 };

function PlanDeck({ plans, testID }: { plans: PlanCard[]; testID?: string }) {
  const start = Math.max(0, plans.findIndex((p) => p.hot));
  const reduced = useReducedMotion();
  const [front, setFront] = useState(start);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const position = useSharedValue(start);
  const from = useSharedValue(start);
  const width = useSharedValue(360);
  const count = plans.length;

  // `velocity`: the swipe's speed in cards per second, carried on by the spring (motion rule 8).
  const turnTo = (i: number, velocity = 0) => {
    setFront(i);
    position.set(reduced ? i : withSpring(i, { ...DECK_SPRING, velocity }));
  };
  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onBegin(() => {
      from.set(position.get());
    })
    .onUpdate((e) => {
      // Motion rule 9: past the first or the last card the deck resists (rubber band) instead of stopping dead.
      position.set(deckStretch(from.get() - e.translationX / width.get(), count));
    })
    .onEnd((e) => {
      runOnJS(turnTo)(deckTarget(position.get(), e.velocityX / width.get(), count), -e.velocityX / width.get());
    });

  const tallest = Math.max(0, ...Object.values(heights));
  return (
    <View style={styles.deckWrap} testID={testID}>
      <GestureDetector gesture={pan}>
        <View style={[styles.deck, tallest ? { height: tallest } : null]} onLayout={(e) => width.set(e.nativeEvent.layout.width)}>
          {plans.map((p, i) => (
            <DeckCard key={p.id} index={i} position={position} width={width} front={front === i} onBringFront={() => turnTo(i)} onHeight={(h) => setHeights((x) => (x[p.id] === h ? x : { ...x, [p.id]: h }))}>
              <Plan plan={p} phone solid />
            </DeckCard>
          ))}
        </View>
      </GestureDetector>
      <View style={styles.deckTabs} accessibilityRole="tablist">
        {plans.map((p, i) => (
          <Tappable
            key={p.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: front === i }}
            onPress={() => turnTo(i)}
            style={[styles.deckTab, front === i ? styles.deckTabOn : null]}
            testID={`plan-tab-${p.id}`}>
            <Text variant="label" color={front === i ? 'cream' : 'primaryPressed'}>
              {p.name}
            </Text>
          </Tappable>
        ))}
      </View>
    </View>
  );
}

function DeckCard(p: {
  index: number;
  position: SharedValue<number>;
  width: SharedValue<number>;
  front: boolean;
  onBringFront: () => void;
  onHeight: (h: number) => void;
  children: ReactNode;
}) {
  const { index, position, width } = p;
  const pose = useAnimatedStyle(() => {
    const d = deckPose(index - position.get());
    return {
      opacity: d.opacity,
      zIndex: d.z,
      transform: [{ perspective: 1100 }, { translateX: d.shift * width.get() }, { rotateY: `${d.rotate}deg` }, { scale: d.scale }],
    };
  });
  return (
    <Animated.View
      style={[styles.deckCard, pose]}
      onLayout={(e) => p.onHeight(e.nativeEvent.layout.height)}
      accessibilityElementsHidden={!p.front}
      importantForAccessibility={p.front ? 'auto' : 'no-hide-descendants'}>
      {p.children}
      {/* A card behind only comes to the front: its button cannot be pressed through the deck. */}
      {p.front ? null : <Tappable noSpring accessibilityLabel="Afficher ce plan" onPress={p.onBringFront} style={StyleSheet.absoluteFill} />}
    </Animated.View>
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

/**
 * One plan. The highlighted one (founder's request of 17/12/2026, « plus premium ») is a deep forest card with a gold
 * edge and halo, cream text and gold ticks, like the Owner Club banner; the others stay frosted glass.
 */
function Plan({ plan: p, phone, solid }: { plan: PlanCard; phone: boolean; solid?: boolean }) {
  const dark = !!p.hot;
  return (
    <View
      style={[styles.card, dark ? styles.hot : frost, phone ? null : styles.cardWide, solid && !dark ? styles.solid : null]}
      testID={`plan-${p.id}`}>
      {dark ? (
        <View style={[StyleSheet.absoluteFill, styles.hotFill]} pointerEvents="none">
          <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
          <LinearGradient colors={gradients.pricingHotGlass} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        </View>
      ) : null}
      {dark ? (
        <View style={styles.tagWrap} pointerEvents="none">
          <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.tag}>
            <Icon name="mci:crown" size={14} color="onGoldDeep" />
            <Text variant="label" color="onGoldDeep">
              Le plus choisi
            </Text>
          </LinearGradient>
        </View>
      ) : null}
      <Text variant="label" align="center" color={dark ? 'goldLight' : 'textMuted'} style={styles.name}>
        {p.name}
      </Text>
      {p.launch ? (
        <View style={[styles.launch, dark ? styles.launchDark : null]}>
          <Text variant="label" color={dark ? 'goldLight' : 'primaryPressed'}>
            {p.launch}
          </Text>
        </View>
      ) : null}
      {p.was ? (
        <Text variant="bodyStrong" align="center" raw style={[styles.was, dark ? styles.wasDark : null]} accessibilityLabel={p.was}>
          {p.was}
        </Text>
      ) : !phone ? (
        <Text variant="bodyStrong" style={styles.ghost} raw>
          {' '}
        </Text>
      ) : null}
      <View style={styles.priceRow}>
        <Text variant="displayXL" raw color={dark ? 'cream' : 'text'}>
          {p.price}
        </Text>
        {p.period ? (
          <Text variant="callout" color={dark ? 'creamSoft' : 'textMuted'}>
            {p.period}
          </Text>
        ) : null}
      </View>
      <Text variant="caption" color={dark ? 'creamSoft' : 'textMuted'} align="center">
        {p.note}
      </Text>
      {p.save ? (
        <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.save}>
          <Text variant="label" color="onGoldDeep">
            {p.save}
          </Text>
        </LinearGradient>
      ) : null}
      <View style={[styles.rule, dark ? styles.ruleDark : null]} />
      <View style={styles.features}>
        {p.features.map((f) => (
          <View key={f.text} style={styles.feature}>
            <View style={[styles.tick, f.ok ? (dark ? styles.tickGold : styles.tickMint) : null]}>
              <Icon name={f.ok ? 'check' : 'x'} size={12} color={f.ok ? (dark ? 'goldLight' : 'primary') : 'textSubtle'} />
            </View>
            <Text variant="callout" color={f.ok ? (dark ? 'cream' : 'text') : 'textSubtle'} style={styles.flex}>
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
  const fg = kind === 'forest' ? 'cream' : kind === 'gold' ? 'onGoldDeep' : 'primaryPressed';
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

const styles = themedStyles(() => ({
  ground: { flex: 1, backgroundColor: colors.background },
  grid: { gap: spacing.lg, paddingTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  deckWrap: { gap: spacing.lg, paddingTop: spacing.lg },
  deck: { width: '100%' },
  deckCard: { position: 'absolute', top: 0, left: '6%', right: '6%' },
  deckTabs: { flexDirection: 'row', alignSelf: 'center', gap: spacing.xs, padding: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.pricingGlass, borderWidth: 1, borderColor: colors.pricingGlassBorder },
  deckTab: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm - 2, borderRadius: radius.pill },
  deckTabOn: { backgroundColor: colors.actionPressed },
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
  solid: { backgroundColor: colors.pricingDeck },
  hot: { backgroundColor: 'transparent', borderColor: colors.pricingHotBorder, borderWidth: 1.5, paddingVertical: CARD_PADDING + spacing.sm, ...shadow.floating, shadowColor: colors.accent, shadowOpacity: 0.35 },
  hotFill: { borderRadius: CARD_RADIUS - 1.5, overflow: 'hidden' },
  tagWrap: { position: 'absolute', top: -14, left: 0, right: 0, alignItems: 'center' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  name: { textTransform: 'uppercase', letterSpacing: 1.4 },
  launchDark: { backgroundColor: colors.goldGlass, borderColor: colors.pricingHotBorder },
  wasDark: { color: colors.creamSoft, opacity: 0.7 },
  ruleDark: { backgroundColor: colors.creamGlass },
  tick: { width: 20, height: 20, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  tickMint: { backgroundColor: colors.pricingLaunch },
  tickGold: { backgroundColor: colors.goldGlass },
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
  save: { alignSelf: 'center', marginTop: spacing.xs, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.pricingGlassButtonBorder, marginVertical: spacing.sm },
  features: { gap: spacing.sm, marginBottom: spacing.md },
  feature: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  flex: { flex: 1 },
  button: { minHeight: 50, borderRadius: BUTTON_RADIUS, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, overflow: 'hidden' },
  buttonFill: { borderRadius: BUTTON_RADIUS },
  forestButton: { backgroundColor: colors.actionPressed },
  glassButton: { backgroundColor: colors.pricingGlassButton, borderWidth: 1, borderColor: colors.pricingGlassButtonBorder },
}));
