import { router, usePathname } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { step as window } from '@/components/intro/timeline';
import { islandOnScroll, islandStart } from '@/features/layout/islandHeader';
import { slideDirection, type Journey } from '@/features/motion/slide';
import { ConcentricScope, ElasticScrollView, Icon, RevealProvider, Tappable, Text, useRevealRegistry } from '@/components/ui';
import { colors, layout, radius, shadow, spacing, gradients, themedStyles } from '@/theme';

import { LanguagePill } from './LanguagePill';
import { useT } from '@/i18n';

type Props = {
  /** Current step (1-based) and total number of steps of the sign-up. */
  step: number;
  steps: number;
  title: string;
  subtitle?: string;
  /** Optional illustration above the title; receives the entrance progress (0 → 1) to animate with the page. */
  hero?: (enter: SharedValue<number>) => ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** Back button action (defaults to the previous screen). */
  onBack?: () => void;
  /** The whole page rises from the bottom (swipe up), as the native "slide from bottom" transition on iPhone. */
  riseIn?: boolean;
  /**
   * A continuous progress bar in place of the dots, with « Étape n sur m · name » under it (Owner sign-up in
   * slides, founder's choice B of 17/12/2026). The bar slides to its new length at each step.
   */
  stage?: string;
};

function StageBar({ step, steps }: { step: number; steps: number }) {
  const reduced = useReducedMotion();
  // Each slide opens with the bar where the previous one left it, then it slides on. Motion rule 5: the fill is the
  // full track moved sideways (transform), never a changing width.
  const fill = useSharedValue(reduced ? step / steps : (step - 1) / steps);
  const track = useSharedValue(0);
  useEffect(() => {
    fill.value = reduced ? step / steps : withTiming(step / steps, { duration: 520, easing: Easing.bezier(0.32, 0.72, 0, 1) });
  }, [fill, step, steps, reduced]);
  const slide = useAnimatedStyle(() => ({ opacity: track.value ? 1 : 0, transform: [{ translateX: -(1 - fill.value) * track.value }] }));
  return (
    <View style={styles.track} onLayout={(e) => track.set(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.trackFill, slide]}>
        <LinearGradient colors={gradients.onboardingProgress} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

/** The step shown last (each step is its own screen): gives the direction of the next slide (motion rule 3). */
let lastJourney: Journey | undefined;

function ProgressDot({ active, done }: { active: boolean; done: boolean }) {
  return <View style={[styles.dot, active ? styles.dotActive : done ? styles.dotDone : null]} />;
}

/**
 * Sign-up frame, in the design of the entry screen and the showcase pages (01/12/2026): sage ground,
 * a round back button, the progress dots and the language pill on top, a title that rises in, then a white
 * rounded panel coming up from below with the form; the main action stays at the bottom of the panel.
 */
export function OnboardingShell({ step, steps, title, subtitle, hero, children, footer, onBack, riseIn, stage }: Props) {
  const t = useT();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const reveal = useRevealRegistry(scroller);
  const insets = useSafeAreaInsets();
  const enter = useSharedValue(0);
  const reduced = useReducedMotion();
  const { height, width } = useWindowDimensions();
  // Founder's request (03/12/2026): the header stays low like on the role choice. On a tablet or computer it is
  // centred and wide enough for the subtitle to fit on one line; on a short window it gets tighter.
  const wide = width >= 768;
  const short = height < 700;
  // On iPhone the stack slides the page up; on the web (no stack animation) the page does it itself.
  const rise = useSharedValue(riseIn && Platform.OS === 'web' && !reduced ? 1 : 0);
  // Motion rule 3: moving between the steps of one journey slides the step in from the right (forward) or the left
  // (back) instead of the fade-and-rise of a first screen. "Reduce motion": no movement.
  const path = usePathname();
  const [direction] = useState(() => (reduced ? 0 : slideDirection(lastJourney, { step, steps, path })));
  const slide = useSharedValue(direction ? 1 : 0);
  useEffect(() => {
    lastJourney = { step, steps, path };
  }, [step, steps, path]);
  useEffect(() => {
    if (direction) {
      enter.value = 1;
      slide.value = withTiming(0, { duration: 420, easing: Easing.bezier(0.32, 0.72, 0, 1) });
    } else enter.value = reduced ? 1 : withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
    rise.value = withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [enter, rise, slide, direction, reduced]);
  const slideIn = useAnimatedStyle(() => ({ transform: [{ translateX: slide.value * direction * width }] }));
  // The header is an island that contracts to its title while the form scrolls down, and opens again on the way
  // up (founder's request, 03/12/2026): the subtitle is never lost, only folded.
  const island = useRef(islandStart());
  const open = useSharedValue(1);
  const [subHeight, setSubHeight] = useState(0);
  const onScroll = (y: number) => {
    const next = islandOnScroll(island.current, y);
    if (next.compact !== island.current.compact) {
      open.value = reduced ? (next.compact ? 0 : 1) : withTiming(next.compact ? 0 : 1, { duration: 360, easing: Easing.bezier(0.32, 0.72, 0, 1) });
    }
    island.current = next;
  };
  const fold = useAnimatedStyle(() => ({ height: subHeight ? open.value * subHeight : undefined, opacity: open.value, overflow: 'hidden' }));
  const islandPad = useAnimatedStyle(() => ({ paddingVertical: spacing.xs + open.value * (spacing.md - spacing.xs) }));
  const page = useAnimatedStyle(() => ({ transform: [{ translateY: rise.value * height }] }));
  const head = useAnimatedStyle(() => {
    const p = window(enter.value, 0.1, 0.6);
    return { opacity: p, transform: [{ translateY: (1 - p) * 16 }] };
  });
  const panel = useAnimatedStyle(() => {
    const p = window(enter.value, 0.25, 1);
    return { opacity: Math.min(1, p * 1.6), transform: [{ translateY: (1 - p) * 80 }] };
  });

  const stepsLabel = t('Étape {0} sur {1}').replace('{0}', String(step)).replace('{1}', String(steps));
  // Slides (founder's choice D of 17/12/2026, palette « Heure dorée » of 30/12/2026): a golden sand head by day, the
  // brown gradient at night, with the picture in a sand ring, the apricot-to-terracotta progress and the question in
  // cocoa (cream at night); the form on a white card that overlaps the head, on the ivory ground; the terracotta main
  // action below the card. The picture shrinks with the subtitle while the form
  // scrolls, to leave the room to the fields.
  const [headHeight, setHeadHeight] = useState(0);
  const bubbleBox = useAnimatedStyle(() => ({ width: BUBBLE_MIN + open.value * (BUBBLE - BUBBLE_MIN), height: BUBBLE_MIN + open.value * (BUBBLE - BUBBLE_MIN) }));
  const bubbleScale = useAnimatedStyle(() => ({ transform: [{ scale: (BUBBLE_MIN + open.value * (BUBBLE - BUBBLE_MIN)) / BUBBLE }] }));
  if (stage) {
    const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/welcome')));
    return (
      <KeyboardAvoidingView style={[styles.root, styles.rootGround]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={[styles.page, page]}>
          <LinearGradient
            colors={gradients.onboardingHead}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.6, y: 1 }}
            style={[styles.forest, { height: headHeight + HEAD_OVERLAP }]}
            pointerEvents="none"
          />
          <View onLayout={(e) => setHeadHeight(e.nativeEvent.layout.height)}>
            <View style={[styles.bar, { paddingTop: insets.top + spacing.sm }]}>
              <Tappable accessibilityRole="button" accessibilityLabel="Retour" onPress={back} style={[styles.back, styles.backGlass]} testID="onboarding-back">
                <Icon name="chevron-left" size={22} color="onboardingTitle" />
              </Tappable>
              <View style={styles.stage} accessibilityLabel={stepsLabel} testID="onboarding-stage">
                <StageBar step={step} steps={steps} />
              </View>
              <LanguagePill />
            </View>
            <Animated.View style={[styles.intro, head, direction ? slideIn : null]}>
              {hero ? (
                <Animated.View style={[styles.bubbleBox, bubbleBox]}>
                  <Animated.View style={bubbleScale}>{hero(enter)}</Animated.View>
                </Animated.View>
              ) : null}
              <View style={styles.flex} testID="onboarding-island">
                <Text variant="label" color="onboardingKicker" testID="onboarding-stage-label">
                  {t('Étape {0} sur {1} · {2}').replace('{0}', String(step)).replace('{1}', String(steps)).replace('{2}', t(stage))}
                </Text>
                <Text variant={short ? 'displayS' : 'displayM'} color="onboardingTitle" accessibilityRole="header">
                  {title}
                </Text>
                {subtitle ? (
                  <Animated.View style={fold}>
                    <View onLayout={(e) => setSubHeight(e.nativeEvent.layout.height)} style={styles.subWrap} testID="onboarding-subtitle">
                      <Text variant="callout" color="onboardingSubtitle">
                        {subtitle}
                      </Text>
                    </View>
                  </Animated.View>
                ) : null}
              </View>
            </Animated.View>
          </View>

          <RevealProvider registry={reveal}>
            <Animated.View style={[styles.cardWrap, panel, direction ? slideIn : null]}>
              <View style={styles.card}>
              <ElasticScrollView
                scrollRef={scroller}
                onScroll={(e) => onScroll(e.nativeEvent.contentOffset.y)}
                scrollEventThrottle={16}
                contentContainerStyle={styles.cardContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                <ConcentricScope outer={radius.xl} gap={layout.screenPadding}>
                  {children}
                </ConcentricScope>
              </ElasticScrollView>
              </View>
            </Animated.View>
            {footer ? (
              <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
                {footer}
              </View>
            ) : null}
          </RevealProvider>
        </Animated.View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Animated.View style={[styles.page, page]}>
        <StatusBar style="dark" />
        <View style={[styles.bar, { paddingTop: insets.top + spacing.sm }]}>
          <Tappable
            accessibilityRole="button"
            accessibilityLabel="Retour"
            onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/welcome')))}
            style={styles.back}
            testID="onboarding-back">
            <Icon name="chevron-left" size={22} />
          </Tappable>
          <View style={styles.dots} accessibilityLabel={stepsLabel}>
            {Array.from({ length: steps }, (_, i) => (
              <ProgressDot key={i} active={i + 1 === step} done={i + 1 < step} />
            ))}
          </View>
          <LanguagePill />
        </View>

        <Animated.View style={[styles.head, wide && styles.headWide, short && styles.headShort, head, direction ? slideIn : null]}>
          <Animated.View style={[styles.island, islandPad]} testID="onboarding-island">
            {/* The island carries the header's colours; the page itself has no header band any more (03/12/2026). */}
            <LinearGradient colors={gradients.welcome} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <Text variant={short ? 'displayS' : 'displayM'} accessibilityRole="header" align={wide ? 'center' : undefined}>
              {title}
            </Text>
            {subtitle ? (
              <Animated.View style={fold}>
                <View onLayout={(e) => setSubHeight(e.nativeEvent.layout.height)} style={styles.subWrap} testID="onboarding-subtitle">
                  <Text variant="callout" color="textMuted" align={wide ? 'center' : undefined}>
                    {subtitle}
                  </Text>
                </View>
              </Animated.View>
            ) : null}
          </Animated.View>
        </Animated.View>

        <Animated.View style={[styles.panel, panel, direction ? slideIn : null]}>
          {/* The footer can point to a field of the form ("go to what is missing"). */}
          <RevealProvider registry={reveal}>
            <ElasticScrollView
              scrollRef={scroller}
              onScroll={(e) => onScroll(e.nativeEvent.contentOffset.y)}
              scrollEventThrottle={16}
              contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {children}
            </ElasticScrollView>
            {footer ? <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>{footer}</View> : null}
          </RevealProvider>
        </Animated.View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const BUBBLE = 84;
const BUBBLE_MIN = 52;
const HEAD_OVERLAP = 72;

const styles = themedStyles(() => ({
  // A step sliding in from the side never makes the page scroll sideways.
  root: { flex: 1, backgroundColor: colors.background, overflow: 'hidden' },
  rootGround: { backgroundColor: colors.onboardingGround },
  flex: { flex: 1 },
  forest: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  backGlass: { backgroundColor: colors.onboardingGlass },
  intro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: layout.screenPadding + spacing.xs,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    maxWidth: layout.maxContentWidth + layout.screenPadding * 2,
    width: '100%',
    alignSelf: 'center',
  },
  bubbleBox: { alignItems: 'center', justifyContent: 'center' },
  cardWrap: { flex: 1, paddingHorizontal: layout.screenPadding },
  card: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...shadow.card,
  },
  cardContent: { gap: spacing.lg, padding: layout.screenPadding, paddingTop: spacing.lg },
  page: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
    gap: spacing.md,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: { flexDirection: 'row', gap: spacing.xs },
  stage: { flex: 1, alignItems: 'center' },
  track: { width: '100%', maxWidth: layout.maxContentWidth, height: 8, borderRadius: radius.pill, backgroundColor: colors.onboardingTrack, overflow: 'hidden' },
  trackFill: { width: '100%', height: '100%', borderRadius: radius.pill, overflow: 'hidden' },
  dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.surface, opacity: 0.7 },
  dotActive: { width: 24, backgroundColor: colors.brand, opacity: 1 },
  dotDone: { backgroundColor: colors.brand, opacity: 0.35 },
  head: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  island: {
    paddingHorizontal: spacing.lg,
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...shadow.card,
  },
  subWrap: { position: 'absolute', left: 0, right: 0, top: 0, paddingTop: spacing.xxs },
  headWide: { maxWidth: layout.maxContentWidth + spacing.xxl * 6 },
  headShort: { paddingTop: spacing.xs, paddingBottom: spacing.md },
  panel: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  content: {
    gap: spacing.lg,
    padding: layout.screenPadding,
    paddingTop: spacing.xl,
    maxWidth: layout.maxContentWidth + layout.screenPadding * 2,
    width: '100%',
    alignSelf: 'center',
  },
  footer: {
    gap: spacing.sm,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    maxWidth: layout.maxContentWidth + layout.screenPadding * 2,
    width: '100%',
    alignSelf: 'center',
  },
}));
