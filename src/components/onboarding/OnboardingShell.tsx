import { router } from 'expo-router';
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
import { ElasticScrollView, Icon, RevealProvider, Tappable, Text, useRevealRegistry } from '@/components/ui';
import { colors, layout, radius, shadow, spacing, gradients } from '@/theme';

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
  // Each slide opens with the bar where the previous one left it, then it slides on.
  const fill = useSharedValue(reduced ? step / steps : (step - 1) / steps);
  useEffect(() => {
    fill.value = reduced ? step / steps : withTiming(step / steps, { duration: 520, easing: Easing.bezier(0.32, 0.72, 0, 1) });
  }, [fill, step, steps, reduced]);
  const width = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.trackFill, width]}>
        <LinearGradient colors={gradients.stageBar} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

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
  // With a picture above it, the header is a centred composition (bubble, title, subtitle) on the sage ground,
  // and the form sits on a white sheet below it (founder's request of 17/12/2026: « melhora o design »).
  const centred = wide || !!hero;
  // On iPhone the stack slides the page up; on the web (no stack animation) the page does it itself.
  const rise = useSharedValue(riseIn && Platform.OS === 'web' && !reduced ? 1 : 0);
  useEffect(() => {
    enter.value = reduced ? 1 : withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
    rise.value = withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [enter, rise, reduced]);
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
  const heroFold = useAnimatedStyle(() => ({
    height: open.value * HALO,
    marginTop: open.value * spacing.md,
    opacity: open.value,
    transform: [{ scale: 0.6 + open.value * 0.4 }],
  }));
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
          {stage ? (
            <View style={styles.stage} accessibilityLabel={t('Étape {0} sur {1}').replace('{0}', String(step)).replace('{1}', String(steps))} testID="onboarding-stage">
              <StageBar step={step} steps={steps} />
            </View>
          ) : (
            <View style={styles.dots} accessibilityLabel={t('Étape {0} sur {1}').replace('{0}', String(step)).replace('{1}', String(steps))}>
              {Array.from({ length: steps }, (_, i) => (
                <ProgressDot key={i} active={i + 1 === step} done={i + 1 < step} />
              ))}
            </View>
          )}
          <LanguagePill />
        </View>

        {stage ? (
          <Text variant="label" color="primary" style={[styles.stageLabel, centred && styles.stageLabelWide]} testID="onboarding-stage-label">
            {t('Étape {0} sur {1} · {2}').replace('{0}', String(step)).replace('{1}', String(steps)).replace('{2}', t(stage))}
          </Text>
        ) : null}
        {hero ? (
          <Animated.View style={[styles.hero, heroFold]}>
            {/* A soft double halo around the bubble, in the leaf green of the progress bar; it folds away with the
                subtitle while the form scrolls, to leave the room to the form. */}
            <View style={styles.haloOuter} pointerEvents="none" />
            <View style={styles.haloInner} pointerEvents="none" />
            {hero(enter)}
          </Animated.View>
        ) : null}
        <Animated.View style={[styles.head, wide && styles.headWide, short && styles.headShort, head]}>
          <Animated.View style={[styles.island, islandPad]} testID="onboarding-island">
            <Text variant={short ? 'displayS' : 'displayM'} accessibilityRole="header" align={centred ? 'center' : undefined}>
              {title}
            </Text>
            {subtitle ? (
              <Animated.View style={fold}>
                <View onLayout={(e) => setSubHeight(e.nativeEvent.layout.height)} style={styles.subWrap} testID="onboarding-subtitle">
                  <Text variant="callout" color="textMuted" align={centred ? 'center' : undefined}>
                    {subtitle}
                  </Text>
                </View>
              </Animated.View>
            ) : null}
          </Animated.View>
        </Animated.View>

        <Animated.View style={[styles.panel, hero && styles.sheet, panel]}>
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

const HALO = 116;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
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
  track: { width: '100%', maxWidth: layout.maxContentWidth, height: 8, borderRadius: radius.pill, backgroundColor: colors.stageTrack, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: radius.pill, overflow: 'hidden' },
  stageLabel: { paddingHorizontal: layout.screenPadding, marginTop: spacing.md, maxWidth: layout.maxContentWidth, width: '100%', alignSelf: 'center' },
  stageLabelWide: { textAlign: 'center' },
  dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.surface, opacity: 0.7 },
  dotActive: { width: 24, backgroundColor: colors.action, opacity: 1 },
  dotDone: { backgroundColor: colors.action, opacity: 0.35 },
  hero: { alignItems: 'center', justifyContent: 'center' },
  haloOuter: { position: 'absolute', width: HALO, height: HALO, borderRadius: radius.pill, backgroundColor: colors.stageTrack, opacity: 0.45 },
  haloInner: { position: 'absolute', width: HALO - 20, height: HALO - 24, borderRadius: radius.pill, backgroundColor: colors.stageTrack, opacity: 0.8 },
  head: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  island: { paddingHorizontal: spacing.sm },
  subWrap: { position: 'absolute', left: 0, right: 0, top: 0, paddingTop: spacing.xxs },
  headWide: { maxWidth: layout.maxContentWidth + spacing.xxl * 6 },
  headShort: { paddingTop: spacing.xs, paddingBottom: spacing.md },
  panel: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  /** The form on a white sheet that rises from the bottom, as on the role choice. */
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    width: '100%',
    maxWidth: layout.maxContentWidth + layout.screenPadding * 4,
    alignSelf: 'center',
    ...shadow.card,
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
});
