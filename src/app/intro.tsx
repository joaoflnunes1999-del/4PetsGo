import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BRAND_LOGO, BRAND_LOGO_RATIO, HANDOFF_MS, INTRO_LOGO_WIDTH, welcomeLogoWidth } from '@/components/intro/brandLogo';
import { NewsScene, PainScene, PriceScene, TrustScene } from '@/components/intro/IntroScenes';
import { step as window } from '@/components/intro/timeline';
import { Button, Tappable, Text } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, layout, radius, spacing } from '@/theme';

const LOGO_HEIGHT = INTRO_LOGO_WIDTH * BRAND_LOGO_RATIO;

/** Showcase pages shown before the sign-in screen (founder's request, 01/12/2026). */
const PAGES = [
  {
    // The pain first (founder's request, 01/12/2026): why people turn to pet sitting.
    key: 'pain',
    Scene: PainScene,
    title: 'Vous partez… et lui ?',
    body: 'Chaque départ pose la même question : qui va s’occuper de lui, et comment savoir qu’il va bien ?',
  },
  {
    key: 'trust',
    Scene: TrustScene,
    title: 'Des Pet Sitters de confiance, près de chez vous',
    body: 'Identité vérifiée, avis des propriétaires et niveaux Paw Points : choisissez en toute sérénité.',
  },
  {
    key: 'price',
    Scene: PriceScene,
    title: 'Le juste prix, fixé ensemble',
    body: 'Proposez votre prix, le Pet Sitter vous répond. Dès que vous êtes d’accord, la mission est réservée.',
  },
  {
    key: 'news',
    Scene: NewsScene,
    title: 'Des nouvelles à chaque étape',
    body: 'Le récit de sa première nuit, une photo toutes les 48 h et un chat rien que pour vous deux.',
  },
] as const;

const GROUNDS = [colors.introMist, colors.introSage, colors.introCream, colors.introMint];

/** Title and text slide a little slower than the page, so the scene and the words separate (parallax). */
function PageText({ x, index, width, title, body }: { x: SharedValue<number>; index: number; width: number; title: string; body: string }) {
  const style = useAnimatedStyle(() => {
    const d = (x.value - index * width) / Math.max(width, 1);
    return {
      opacity: interpolate(Math.abs(d), [0, 0.6], [1, 0], 'clamp'),
      transform: [{ translateX: d * width * 0.35 }],
    };
  });
  return (
    <Animated.View style={[styles.text, style]}>
      <Text variant="displayM" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="body" color="text">
        {body}
      </Text>
    </Animated.View>
  );
}

function Dot({ x, index, width }: { x: SharedValue<number>; index: number; width: number }) {
  const style = useAnimatedStyle(() => {
    const d = Math.abs(x.value / Math.max(width, 1) - index);
    return {
      width: interpolate(d, [0, 1], [24, 8], 'clamp'),
      opacity: interpolate(d, [0, 1], [1, 0.3], 'clamp'),
    };
  });
  return <Animated.View style={[styles.dot, style]} />;
}

export default function IntroScreen() {
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [page, setPage] = useState(0);
  const x = useSharedValue(0);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
  });
  // The current page follows the scroll position (swipe, "Suivant", web scroll snapping alike).
  const pageWidth = size.width;
  useAnimatedReaction(
    () => (pageWidth ? Math.round(x.value / pageWidth) : 0),
    (current, previous) => {
      if (current !== previous) scheduleOnRN(setPage, current);
    },
  );
  const ground = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      x.value,
      GROUNDS.map((_, i) => i * Math.max(size.width, 1)),
      GROUNDS,
    ),
  }));

  const last = page === PAGES.length - 1;
  // Hand-off to the entry screen (founder's request, 03/12/2026): the pages fade into the logo's green while
  // the logo glides to the centre of the screen and grows to its entry-screen size; the entry screen then
  // starts from exactly there (`from=intro`).
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  const [leaving, setLeaving] = useState(false);
  const exit = useSharedValue(0);
  const reduced = useReducedMotion();
  const logoTop = insets.top + spacing.xs;
  const toCentre = screen.height / 2 - (logoTop + LOGO_HEIGHT / 2);
  const toScale = screen.width ? welcomeLogoWidth(screen.width, screen.height, insets.top) / INTRO_LOGO_WIDTH : 1;
  const logoStyle = useAnimatedStyle(() => {
    const p = exit.value;
    return {
      transform: [{ translateY: p * toCentre }, { scale: 1 + p * (toScale - 1) }],
    };
  });
  const contentStyle = useAnimatedStyle(() => ({
    opacity: 1 - window(exit.value, 0, 0.45),
  }));
  const handoffGround = useAnimatedStyle(() => ({
    opacity: window(exit.value, 0, 0.7),
  }));
  const goToWelcome = () => {
    useAppStore.getState().markIntroSeen();
    router.replace({ pathname: '/welcome', params: { from: 'intro' } });
  };
  const finish = () => {
    if (leaving) return;
    setLeaving(true);
    if (reduced || !screen.width) {
      goToWelcome();
      return;
    }
    exit.set(
      withTiming(1, { duration: HANDOFF_MS, easing: Easing.inOut(Easing.cubic) }, (done) => {
        if (done) scheduleOnRN(goToWelcome);
      }),
    );
  };
  const next = () => {
    if (last) finish();
    else
      scrollRef.current?.scrollTo({
        x: (page + 1) * size.width,
        animated: true,
      });
  };
  const sceneHeight = Math.max(220, size.height * 0.52);
  const sceneWidth = Math.min(size.width, layout.maxContentWidth) - layout.screenPadding * 2;

  return (
    <Animated.View
      style={[styles.root, ground]}
      onLayout={(e) =>
        setScreen({
          width: e.nativeEvent.layout.width,
          height: e.nativeEvent.layout.height,
        })
      }>
      <StatusBar style="dark" />
      <Animated.View style={[styles.flex, contentStyle]} pointerEvents={leaving ? 'none' : 'auto'}>
        <View style={[styles.top, { paddingTop: logoTop, minHeight: logoTop + LOGO_HEIGHT }]}>
          {!last ? (
            <Tappable accessibilityRole="button" onPress={finish} style={styles.skip} testID="intro-skip">
              <Text variant="bodyStrong" color="text">
                Passer
              </Text>
            </Tappable>
          ) : null}
        </View>

        <View
          style={styles.flex}
          onLayout={(e) =>
            setSize({
              width: e.nativeEvent.layout.width,
              height: e.nativeEvent.layout.height,
            })
          }>
          {size.width ? (
            <Animated.ScrollView
              ref={scrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onScroll={onScroll}
              scrollEventThrottle={16}
              testID="intro-pager">
              {PAGES.map(({ key, Scene, title, body }, i) => (
                <View key={key} style={[styles.page, { width: size.width, height: size.height }]} testID={`intro-page-${key}`}>
                  <View
                    style={[styles.scene, { width: sceneWidth, height: sceneHeight }]}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants">
                    <Scene active={page === i} width={sceneWidth} height={sceneHeight} />
                  </View>
                  <PageText x={x} index={i} width={size.width} title={title} body={body} />
                </View>
              ))}
            </Animated.ScrollView>
          ) : null}
        </View>

        <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          <View style={styles.dots}>
            {PAGES.map((p, i) => (
              <Dot key={p.key} x={x} index={i} width={size.width} />
            ))}
          </View>
          <Button label={last ? 'Commencer' : 'Suivant'} onPress={next} testID={last ? 'intro-start' : 'intro-next'} />
        </View>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, handoffGround]} pointerEvents="none">
        <LinearGradient colors={gradients.logoGround} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View
        style={[styles.logo, { top: logoTop, left: (screen.width - INTRO_LOGO_WIDTH) / 2 }, logoStyle]}
        pointerEvents="none"
        testID="intro-logo">
        <Image source={BRAND_LOGO} style={{ width: INTRO_LOGO_WIDTH, height: LOGO_HEIGHT }} contentFit="contain" accessibilityLabel="4PetsGo" />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    paddingHorizontal: layout.screenPadding,
  },
  logo: { position: 'absolute' },
  skip: { paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  page: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    paddingBottom: spacing.xl,
  },
  scene: { alignItems: 'center', justifyContent: 'center' },
  text: {
    gap: spacing.sm,
    paddingHorizontal: layout.screenPadding,
    maxWidth: layout.maxContentWidth,
    width: '100%',
  },
  bottom: {
    gap: spacing.lg,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs },
  dot: { height: 8, borderRadius: radius.pill, backgroundColor: colors.action },
});
