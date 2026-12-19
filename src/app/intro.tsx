import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams, type Href } from 'expo-router';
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
import { RoleChoice, SlideBody, SlideOverlay, SlidePhoto, SLIDES, slideGround, useSlideReveal, type Slide } from '@/components/intro/PhotoSlides';
import { step as window } from '@/components/intro/timeline';
import { Button, Tappable, Text, useRowStretch } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, layout, radius, spacing, themedStyles } from '@/theme';

const LOGO_HEIGHT = INTRO_LOGO_WIDTH * BRAND_LOGO_RATIO;
/** Widest the story gets: a portrait column on tablets and computers. */
const INTRO_COLUMN_WIDTH = 480;

/** Share of the screen height taken by the photo of each page (mockups approved on 19/12/2026). */
const PHOTO_SHARE = 0.66;
const HOUSE_SIZE = 54;

/**
 * Showcase pages shown before the sign-in screen (founder's request, 01/12/2026), also opened from the « i » of the
 * entry screen. Photo design since 19/12/2026 (mockups approved the same day, replaces the drawn scenes and the Owner
 * Club page): one story in the order it happens, told in `components/intro/PhotoSlides`; the last page offers the two
 * ways in and sign-in.
 */
type PageProps = { slide: Slide; index: number; active: boolean; x: SharedValue<number>; width: number; height: number; bottomSpace: number; onRole: (path: Href) => void };

function Page({ slide, index, active, x, width, height, bottomSpace, onRole }: PageProps) {
  const t = useSlideReveal(active);
  const photoHeight = Math.round(height * PHOTO_SHARE);
  // Title and words slide a little slower than the page, so the photo and the words separate (parallax).
  const parallax = useAnimatedStyle(() => {
    const d = (x.value - index * width) / Math.max(width, 1);
    return { opacity: interpolate(Math.abs(d), [0, 0.6], [1, 0], 'clamp'), transform: [{ translateX: d * width * 0.35 }] };
  });
  return (
    <View style={{ width, height }} testID={`intro-page-${slide.key}`}>
      <SlidePhoto slide={slide} active={active} height={photoHeight} />
      <SlideOverlay slide={slide} t={t} width={width} photoHeight={photoHeight} />
      <Animated.View style={[styles.pageBody, { paddingBottom: bottomSpace }, parallax]}>
        <SlideBody slide={slide} t={t}>
          {slide.key === 'choose' ? (
            <RoleChoice t={t} onOwner={() => onRole('/onboarding/owner')} onSitter={() => onRole('/onboarding/sitter')} onSignIn={() => onRole('/welcome?signin=1')} />
          ) : null}
        </SlideBody>
      </Animated.View>
    </View>
  );
}

function Dot({ x, index, width }: { x: SharedValue<number>; index: number; width: number }) {
  const style = useAnimatedStyle(() => {
    const d = Math.abs(x.value / Math.max(width, 1) - index);
    return {
      width: interpolate(d, [0, 1], [26, 7], 'clamp'),
      opacity: interpolate(d, [0, 1], [1, 0.22], 'clamp'),
    };
  });
  return <Animated.View style={[styles.dot, style]} />;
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
  const grounds = SLIDES.map(slideGround);
  const ground = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      x.value,
      grounds.map((_, i) => i * Math.max(size.width, 1)),
      grounds,
    ),
  }));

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
  const bottomSpace = last ? Math.max(insets.bottom, spacing.lg) : bottomHeight + spacing.md;

  return (
    <Animated.View
      style={[styles.root, ground]}
      onLayout={(e) =>
        setScreen({
          width: e.nativeEvent.layout.width,
          height: e.nativeEvent.layout.height,
        })
      }>
      <StatusBar style="light" />
      <Animated.View style={[styles.column, contentStyle]} pointerEvents={leaving ? 'none' : 'auto'}>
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
                {SLIDES.map((s, i) => (
                  <Page key={s.key} slide={s} index={i} active={page === i} x={x} width={size.width} height={size.height} bottomSpace={bottomSpace} onRole={startWith} />
                ))}
              </Animated.ScrollView>
            </Animated.View>
          ) : null}
        </View>

        <View style={[styles.top, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
          <View style={styles.house}>
            <Image source={require('@/assets/images/logo-house.png')} style={styles.houseImage} contentFit="contain" accessibilityLabel="4PetsGo" />
          </View>
          {!last ? (
            <Tappable accessibilityRole="button" onPress={finish} style={styles.skip} testID="intro-skip">
              <Text variant="bodyStrong" style={styles.skipText}>
                Passer
              </Text>
            </Tappable>
          ) : null}
        </View>

        {!last ? (
          <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]} onLayout={(e) => setBottomHeight(e.nativeEvent.layout.height)}>
            <View style={styles.dots}>
              {SLIDES.map((s, i) => (
                <Dot key={s.key} x={x} index={i} width={size.width} />
              ))}
            </View>
            <Button label={page === 0 ? 'Découvrir' : 'Suivant'} onPress={next} testID="intro-next" />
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
    </Animated.View>
  );
}

const styles = themedStyles(() => ({
  root: { flex: 1 },
  flex: { flex: 1 },
  // On a computer the story keeps the phone's portrait framing, centred on the page's ground (heads are never cropped).
  column: { flex: 1, width: '100%', maxWidth: INTRO_COLUMN_WIDTH, alignSelf: 'center', overflow: 'hidden' },
  pageBody: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignSelf: 'center',
    width: '100%',
    maxWidth: layout.maxContentWidth,
    marginHorizontal: 'auto',
  },
  top: {
    position: 'absolute',
    left: layout.screenPadding,
    right: layout.screenPadding,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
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
  houseImage: { width: 34, height: 30 },
  skip: { paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  skipText: { color: colors.introOnPhoto, textShadowColor: colors.introPhotoShade, textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    marginHorizontal: 'auto',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { height: 7, borderRadius: radius.pill, backgroundColor: colors.action },
}));
