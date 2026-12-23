import { Image } from 'expo-image';
import { turnPage } from '@/features/motion/pageTurn';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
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
import { ChapterRing, FRAME, RoleChoice, SlideBody, SlideFrame, SLIDES, useSlideReveal, type Slide } from '@/components/intro/PhotoSlides';
import { step as window } from '@/components/intro/timeline';
import { Button, Glass, Tappable, Text, useRowStretch } from '@/components/ui';
import { frameScale, twoColumns } from '@/features/intro/layout';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, layout, radius, spacing, themedStyles } from '@/theme';

const LOGO_HEIGHT = INTRO_LOGO_WIDTH * BRAND_LOGO_RATIO;
/** Widest the story gets on a phone or tablet: a portrait column (computers get two columns, `twoColumns`). */
const INTRO_COLUMN_WIDTH = 480;
/** Widest the two columns get on a computer. */
const WIDE_COLUMN_WIDTH = 1180;
const HOUSE_SIZE = 40;
/** Biggest frame on a computer (scale of the 270 × 405 frame). */
const WIDE_FRAME_MAX = 1.6;

/**
 * Showcase pages shown before the sign-in screen (founder's request, 01/12/2026), also opened from the « i » of the
 * entry screen. Five felt pages of one story since 22/12/2026 (`components/intro/PhotoSlides`), with a ring capsule
 * that shows the chapter; the last page offers the two ways in and sign-in. Phone: the frame above the words; computer: the frame on the left.
 */
type PageProps = {
  slide: Slide;
  index: number;
  active: boolean;
  x: SharedValue<number>;
  width: number;
  height: number;
  topSpace: number;
  bottomSpace: number;
  wide: boolean;
  onRole: (path: Href) => void;
};

function Page({ slide, index, active, x, width, height, topSpace, bottomSpace, wide, onRole }: PageProps) {
  const t = useSlideReveal(active);
  const [area, setArea] = useState({ width: 0, height: 0 });
  // The words slide a little slower than the page, so the frame and the words separate (parallax).
  const parallax = useAnimatedStyle(() => {
    const d = (x.value - index * width) / Math.max(width, 1);
    return { opacity: interpolate(Math.abs(d), [0, 0.6], [1, 0], 'clamp'), transform: [{ translateX: d * width * 0.35 }] };
  });
  const scale = frameScale(FRAME, area, wide ? WIDE_FRAME_MAX : 1);
  const body = (
    <SlideBody slide={slide} t={t} wide={wide}>
      {slide.key === 'choose' ? (
        <RoleChoice t={t} onOwner={() => onRole('/onboarding/owner')} onSitter={() => onRole('/onboarding/sitter')} onSignIn={() => onRole('/welcome?signin=1')} />
      ) : null}
    </SlideBody>
  );
  return (
    <View style={[{ width, height, paddingTop: topSpace }, wide ? styles.pageWide : null]} testID={`intro-page-${slide.key}`}>
      <View style={styles.frameArea} onLayout={(e) => setArea({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
        {area.height ? <SlideFrame slide={slide} active={active} scale={scale} t={t} /> : null}
      </View>
      {wide ? (
        <View style={[styles.wordsWide, { paddingBottom: bottomSpace }]}>
          <Animated.View style={[styles.wordsColumn, parallax]}>{body}</Animated.View>
        </View>
      ) : (
        <Animated.View style={[styles.words, { paddingBottom: bottomSpace }, parallax]}>{body}</Animated.View>
      )}
    </View>
  );
}

export default function IntroScreen() {
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [bottomHeight, setBottomHeight] = useState(0);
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
  const [topHeight, setTopHeight] = useState(0);
  const last = page === SLIDES.length - 1;
  // Hand-off to the entry screen (founder's request, 03/12/2026): the pages fade into the logo's green while the
  // full logo appears, glides to the centre of the screen and grows to its entry-screen size; the entry screen then
  // starts from exactly there (`from=intro`).
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  const [leaving, setLeaving] = useState(false);
  const exit = useSharedValue(0);
  const reduced = useReducedMotion();
  const logoTop = insets.top + spacing.sm;
  const toCentre = screen.height / 2 - (logoTop + LOGO_HEIGHT / 2);
  const toScale = screen.width ? welcomeLogoWidth(screen.width, screen.height, insets.top) / INTRO_LOGO_WIDTH : 1;
  const logoStyle = useAnimatedStyle(() => {
    const p = exit.value;
    return {
      opacity: window(p, 0, 0.35),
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
    // Web beta: the page turns behind the kit's wave of colour.
    if (turnPage(goToWelcome)) return;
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
  // Last page: « J'ai un animal », « Je suis Pet Sitter » (their sign-up, from step 2) or « Me connecter ».
  const startWith = (path: Href) => {
    useAppStore.getState().markIntroSeen();
    router.replace(path);
  };
  const next = () =>
    scrollRef.current?.scrollTo({
      x: (page + 1) * size.width,
      animated: true,
    });
  const wide = twoColumns(screen.width, screen.height, Platform.OS === 'web');
  const topSpace = topHeight + spacing.sm;
  // Computer: the words and the button end level with the bottom of the frame (same fit as `Page`).
  const wideArea = { width: size.width / 2, height: size.height - topSpace };
  const wideFrameGap = (wideArea.height - FRAME.h * frameScale(FRAME, wideArea, WIDE_FRAME_MAX)) / 2;
  const wideColumn = Math.min(460, size.width / 2 - spacing.xl * 2);
  const bottomSpace = wide
    ? Math.max(wideFrameGap, spacing.xl) + (last ? 0 : bottomHeight + spacing.lg)
    : last
      ? Math.max(insets.bottom, spacing.lg)
      : bottomHeight + spacing.md;

  // The logo is a button back to the sign-in screen, where the member was (founder's request of 23/12/2026).
  const brand = (
    <Tappable accessibilityRole="button" accessibilityLabel="Retour à la connexion" onPress={finish} style={styles.brand} testID="intro-home" glass>
      <View style={styles.house}>
        <Image source={require('@/assets/images/logo-house.png')} style={styles.houseImage} contentFit="contain" />
      </View>
      <Text variant="title" style={styles.brandName} raw>
        4PetsGo
      </Text>
    </Tappable>
  );
  const skip = !last ? (
    <Tappable accessibilityRole="button" onPress={finish} style={styles.skip} testID="intro-skip" glass>
      <Glass radius={radius.pill} interactive />
      <Text variant="bodyStrong" color="text">
        Passer
      </Text>
    </Tappable>
  ) : (
    <View style={styles.skip} />
  );
  const ring = size.width ? <ChapterRing x={x} pageWidth={size.width} page={page} /> : null;

  return (
    <View
      style={styles.root}
      onLayout={(e) =>
        setScreen({
          width: e.nativeEvent.layout.width,
          height: e.nativeEvent.layout.height,
        })
      }>
      <View style={styles.disc} pointerEvents="none" />
      <Animated.View style={[styles.column, wide ? styles.columnWide : null, contentStyle]} pointerEvents={leaving ? 'none' : 'auto'}>
        <View
          style={styles.flex}
          onLayout={(e) =>
            setSize({
              width: e.nativeEvent.layout.width,
              height: e.nativeEvent.layout.height,
            })
          }>
          {size.width && topHeight ? (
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
                {SLIDES.map((s, i) => (
                  <Page
                    key={s.key}
                    slide={s}
                    index={i}
                    active={page === i}
                    x={x}
                    width={size.width}
                    height={size.height}
                    topSpace={topSpace}
                    bottomSpace={bottomSpace}
                    wide={wide}
                    onRole={startWith}
                  />
                ))}
              </Animated.ScrollView>
            </Animated.View>
          ) : null}
        </View>

        <View style={[styles.top, { top: insets.top + spacing.sm }]} pointerEvents="box-none" onLayout={(e) => setTopHeight(insets.top + spacing.sm + e.nativeEvent.layout.height)}>
          {wide ? (
            <View style={styles.topRow}>
              {brand}
              {ring}
              {skip}
            </View>
          ) : (
            <>
              <View style={styles.topRow}>
                {brand}
                {skip}
              </View>
              {ring}
            </>
          )}
        </View>

        {!last ? (
          <View
            style={[
              styles.bottom,
              wide
                ? { left: size.width / 2 + spacing.xl, right: 'auto', marginHorizontal: 0, width: wideColumn, paddingHorizontal: 0, bottom: Math.max(wideFrameGap, spacing.xl) }
                : { paddingBottom: Math.max(insets.bottom, spacing.lg) },
            ]}
            onLayout={(e) => setBottomHeight(e.nativeEvent.layout.height)}>
            <Button label={page === 0 ? 'Découvrir' : 'Suivant'} icon="arrow-right" onPress={next} testID="intro-next" />
          </View>
        ) : null}
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, handoffGround]} pointerEvents="none">
        <LinearGradient colors={gradients.logoGround} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View
        style={[styles.logo, { top: logoTop, left: (screen.width - INTRO_LOGO_WIDTH) / 2 }, logoStyle]}
        pointerEvents="none"
        testID="intro-logo">
        <Image source={brandLogo()} style={{ width: INTRO_LOGO_WIDTH, height: LOGO_HEIGHT }} contentFit="contain" />
      </Animated.View>
    </View>
  );
}

const styles = themedStyles(() => ({
  root: { flex: 1, backgroundColor: colors.background, overflow: 'hidden' },
  flex: { flex: 1 },
  /** Pale green disc behind the header (mockups of 21/12/2026). */
  disc: { position: 'absolute', right: -140, top: -90, width: 380, height: 380, borderRadius: 190, backgroundColor: colors.introGround },
  column: { flex: 1, width: '100%', maxWidth: INTRO_COLUMN_WIDTH, alignSelf: 'center', overflow: 'hidden' },
  columnWide: { maxWidth: WIDE_COLUMN_WIDTH },
  pageWide: { flexDirection: 'row' },
  frameArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  words: { paddingHorizontal: spacing.xl },
  wordsWide: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: spacing.xl },
  wordsColumn: { width: '100%', maxWidth: 460 },
  top: {
    position: 'absolute',
    left: layout.screenPadding,
    right: layout.screenPadding,
    gap: spacing.sm,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, paddingRight: spacing.sm, borderRadius: radius.pill },
  brandName: { fontSize: 18, fontWeight: '800' },
  logo: { position: 'absolute' },
  house: {
    width: HOUSE_SIZE,
    height: HOUSE_SIZE,
    borderRadius: HOUSE_SIZE / 2,
    backgroundColor: colors.introGlass,
    borderColor: colors.introGlassBorder,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /** The drawing's weight sits low and right in its box (chimney, ground arc): nudged to the circle's optical centre. */
  houseImage: { width: 26, height: 23, transform: [{ translateX: -0.5 }, { translateY: -1.5 }] },
  skip: { minWidth: 60, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: radius.pill },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    marginHorizontal: 'auto',
    paddingHorizontal: spacing.xl,
  },
}));
