import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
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

import { BRAND_LOGO_RATIO, brandLogo, HANDOFF_MS, INTRO_LOGO_WIDTH, welcomeLogoWidth } from '@/components/intro/brandLogo';
import { NewsScene, PriceScene, TrustScene } from '@/components/intro/IntroScenes';
import { ClubScene, HelloScene, PainScene, ProScene } from '@/components/intro/ShowcaseScenes';
import { tr, useLanguage } from '@/i18n';
import { step as window } from '@/components/intro/timeline';
import { Button, Icon, Tappable, Text, useRowStretch } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, layout, radius, spacing, themedStyles } from '@/theme';

const LOGO_HEIGHT = INTRO_LOGO_WIDTH * BRAND_LOGO_RATIO;

type Tone = 'green' | 'gold' | 'forest';

/**
 * Showcase pages shown before the sign-in screen (founder's request, 01/12/2026), in the current design and with
 * the Owner Club and 4PetsGo Pro since 06/12/2026 (mockups approved the same day): a presentation first, then the
 * pain, the three answers, the Club and Pro. Also opened from the « i » of the entry screen. The end of each title
 * gets a highlighter stroke, as on the site.
 */
/** Pages whose scene starts right under the logo and takes more of the height (founder's request, 06/12/2026). */
const TOP_SCENE: Record<string, number> = { hello: 0.58, pain: 0.7 };

const PAGES = [
  { key: 'hello', Scene: HelloScene, tone: 'green', big: true, title: 'Bienvenue sur', mark: '4PetsGo', body: 'Des Pet Sitters de confiance près de chez vous, pour la garde, les visites et les promenades.' },
  // The pain first (founder's request, 01/12/2026): why people turn to pet sitting.
  { key: 'pain', Scene: PainScene, tone: 'green', title: 'Vous partez…', mark: 'et lui ?', body: 'Qui va s’occuper de lui, et comment savoir qu’il va bien ?' },
  {
    key: 'trust',
    Scene: TrustScene,
    tone: 'green',
    title: 'Des Pet Sitters de confiance,',
    mark: 'près de chez vous',
    body: 'Identité vérifiée, avis des propriétaires et niveaux Paw Points : choisissez en toute sérénité.',
  },
  { key: 'price', Scene: PriceScene, tone: 'green', title: 'Le juste prix,', mark: 'fixé ensemble', body: 'Proposez votre prix, le Pet Sitter vous répond. Dès que vous êtes d’accord, la mission est réservée.' },
  { key: 'news', Scene: NewsScene, tone: 'green', title: 'Des nouvelles', mark: 'à chaque étape', body: 'Le récit de sa première nuit, une photo toutes les 48 h et un chat rien que pour vous deux.' },
  { key: 'club', Scene: ClubScene, tone: 'gold', badge: 'Owner Club', title: 'Vos vacances,', mark: 'au bon moment', body: 'L’agenda de tous les Pet Sitters pour choisir vos dates.' },
  { key: 'pro', Scene: ProScene, tone: 'forest', badge: '4PetsGo Pro', title: 'Pet Sitter ?', mark: 'Gagnez plus', body: 'Inscription gratuite. Pro en option, quand vous voulez aller plus loin.' },
] as const satisfies readonly { key: string; Scene: unknown; tone: Tone; title: string; mark: string; body: string; badge?: string; big?: boolean }[];

const introGrounds = () => [colors.introHello, colors.introPain, colors.introTrust, colors.introPrice, colors.introNews, colors.introClub, colors.introPro];

/** Title and text slide a little slower than the page, so the scene and the words separate (parallax). */
function PageText({ x, index, width, page }: { x: SharedValue<number>; index: number; width: number; page: (typeof PAGES)[number] }) {
  const language = useLanguage();
  const style = useAnimatedStyle(() => {
    const d = (x.value - index * width) / Math.max(width, 1);
    return {
      opacity: interpolate(Math.abs(d), [0, 0.6], [1, 0], 'clamp'),
      transform: [{ translateX: d * width * 0.35 }],
    };
  });
  const forest = page.tone === 'forest';
  const badge = 'badge' in page ? page.badge : undefined;
  // The presentation page: bigger words, to use the room (founder's request, 06/12/2026).
  const big = 'big' in page && page.big;
  return (
    <Animated.View style={[styles.text, style]}>
      {badge ? (
        <View style={styles.badge}>
          <Icon name={page.tone === 'gold' ? 'mci:crown' : 'mci:check-decagram'} size={14} color="accentStrong" />
          <Text variant="caption" color="accentStrong" style={styles.bold}>
            {badge}
          </Text>
        </View>
      ) : null}
      {/* The highlighted end of the title: both halves are translated, then drawn as one sentence. */}
      <Text variant={big ? 'displayL' : 'displayM'} accessibilityRole="header" color={forest ? 'introProText' : 'text'} style={big ? null : styles.title} raw>
        {tr(page.title, language)}{' '}
        <Text
          variant={big ? 'displayL' : 'displayM'}
          raw
          style={[big ? null : styles.title, forest ? null : { backgroundColor: page.tone === 'gold' ? colors.introMarkGold : colors.introMark }]}
          color={forest ? 'accent' : 'text'}>
          {tr(page.mark, language)}
        </Text>
      </Text>
      <Text variant={big ? 'displayS' : 'body'} color={forest ? 'introProMuted' : 'text'} style={big ? styles.bigBody : styles.body}>
        {page.body}
      </Text>
    </Animated.View>
  );
}

function Dot({ x, index, width, forest }: { x: SharedValue<number>; index: number; width: number; forest: boolean }) {
  const style = useAnimatedStyle(() => {
    const d = Math.abs(x.value / Math.max(width, 1) - index);
    return {
      width: interpolate(d, [0, 1], [24, 8], 'clamp'),
      opacity: interpolate(d, [0, 1], [1, 0.3], 'clamp'),
    };
  });
  return <Animated.View style={[styles.dot, forest ? styles.dotGold : null, style]} />;
}

export default function IntroScreen() {
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [page, setPage] = useState(0);
  const x = useSharedValue(0);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const stretch = useRowStretch(scrollRef);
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
  const grounds = introGrounds();
  const ground = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      x.value,
      grounds.map((_, i) => i * Math.max(size.width, 1)),
      grounds,
    ),
  }));

  const last = page === PAGES.length - 1;
  const forest = PAGES[page]?.tone === 'forest';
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
  // The forest Pro page hides the logo (« 4Pets » is forest too); it comes back for the hand-off.
  const proAt = (PAGES.length - 1) * Math.max(size.width, 1);
  const logoStyle = useAnimatedStyle(() => {
    const p = exit.value;
    const onPro = interpolate(x.value, [proAt - Math.max(size.width, 1) * 0.6, proAt], [0, 1], 'clamp');
    return {
      opacity: Math.max(1 - onPro, p),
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
  // Opened from the « i » of the entry screen: back to it (no second entry screen on the stack).
  const fromWelcome = useLocalSearchParams<{ from?: string }>().from === 'welcome';
  const finish = () => {
    if (leaving) return;
    if (fromWelcome && router.canGoBack()) {
      useAppStore.getState().markIntroSeen();
      router.back();
      return;
    }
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
  // The pain page has a short text: its scene (big dog photo, plane, worries) gets more room.
  const sceneHeight = (key: string) => Math.max(220, size.height * (TOP_SCENE[key] ?? 0.52));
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
              <Text variant="bodyStrong" color={forest ? 'introProText' : 'text'}>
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
            // Motion rule 9: the first and last pages stretch and spring back (web wheel; native bounce on iPhone).
            <Animated.View style={[styles.flex, stretch]}>
            <Animated.ScrollView
              ref={scrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onScroll={onScroll}
              scrollEventThrottle={16}
              testID="intro-pager">
              {PAGES.map((p, i) => (
                <View key={p.key} style={[styles.page, TOP_SCENE[p.key] ? styles.pageTop : null, { width: size.width, height: size.height }]} testID={`intro-page-${p.key}`}>
                  <View
                    style={[styles.scene, { width: sceneWidth, height: sceneHeight(p.key) }]}
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants">
                    <p.Scene active={page === i} width={sceneWidth} height={sceneHeight(p.key)} />
                  </View>
                  <PageText x={x} index={i} width={size.width} page={p} />
                </View>
              ))}
            </Animated.ScrollView>
            </Animated.View>
          ) : null}
        </View>

        <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          <View style={styles.dots}>
            {PAGES.map((p, i) => (
              <Dot key={p.key} x={x} index={i} width={size.width} forest={forest} />
            ))}
          </View>
          <Button label={last ? 'Commencer' : page === 0 ? 'Découvrir' : 'Suivant'} variant={last ? 'accent' : 'primary'} onPress={next} testID={last ? 'intro-start' : 'intro-next'} />
        </View>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, handoffGround]} pointerEvents="none">
        <LinearGradient colors={gradients.logoGround} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View
        style={[styles.logo, { top: logoTop, left: (screen.width - INTRO_LOGO_WIDTH) / 2 }, logoStyle]}
        pointerEvents="none"
        testID="intro-logo">
        <Image source={brandLogo()} style={{ width: INTRO_LOGO_WIDTH, height: LOGO_HEIGHT }} contentFit="contain" accessibilityLabel="4PetsGo" />
      </Animated.View>
    </Animated.View>
  );
}

const styles = themedStyles(() => ({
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
  pageTop: { justifyContent: 'flex-start', gap: spacing.lg },
  bigBody: { fontWeight: '400', lineHeight: 27 },
  /** The other pages: a little bigger than the screens' Title 2 and Body (founder's request, 06/12/2026). */
  title: { fontSize: 27, lineHeight: 33 },
  body: { fontSize: 19, lineHeight: 25 },
  scene: { alignItems: 'center', justifyContent: 'center' },
  text: {
    gap: spacing.sm,
    paddingHorizontal: layout.screenPadding,
    maxWidth: layout.maxContentWidth,
    width: '100%',
  },
  bottom: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    gap: spacing.lg,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs },
  dot: { height: 8, borderRadius: radius.pill, backgroundColor: colors.action },
  dotGold: { backgroundColor: colors.accent },
  bold: { fontWeight: '700' },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
}));
