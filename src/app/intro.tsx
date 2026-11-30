import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NewsScene, PainScene, PriceScene, TrustScene } from '@/components/intro/IntroScenes';
import { Logo } from '@/components/Logo';
import { Button, Tappable, Text } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { colors, layout, radius, spacing } from '@/theme';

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
    return { opacity: interpolate(Math.abs(d), [0, 0.6], [1, 0], 'clamp'), transform: [{ translateX: d * width * 0.35 }] };
  });
  return (
    <Animated.View style={[styles.text, style]}>
      <Text variant="displayM" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="body" color="textMuted">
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
    backgroundColor: interpolateColor(x.value, GROUNDS.map((_, i) => i * Math.max(size.width, 1)), GROUNDS),
  }));

  const last = page === PAGES.length - 1;
  const finish = () => {
    useAppStore.getState().markIntroSeen();
    router.replace('/welcome');
  };
  const next = () => {
    if (last) finish();
    else scrollRef.current?.scrollTo({ x: (page + 1) * size.width, animated: true });
  };
  const sceneHeight = Math.max(220, size.height * 0.52);
  const sceneWidth = Math.min(size.width, layout.maxContentWidth) - layout.screenPadding * 2;

  return (
    <Animated.View style={[styles.root, ground]}>
      <StatusBar style="dark" />
      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        <Logo size={44} wordmark={false} />
        {!last ? (
          <Tappable accessibilityRole="button" onPress={finish} style={styles.skip} testID="intro-skip">
            <Text variant="bodyStrong" color="textMuted">
              Passer
            </Text>
          </Tappable>
        ) : null}
      </View>

      <View style={styles.flex} onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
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
                <View style={[styles.scene, { width: sceneWidth, height: sceneHeight }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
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
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: layout.screenPadding, minHeight: 44 },
  skip: { paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  page: { alignItems: 'center', justifyContent: 'center', gap: spacing.xl, paddingBottom: spacing.xl },
  scene: { alignItems: 'center', justifyContent: 'center' },
  text: { gap: spacing.sm, paddingHorizontal: layout.screenPadding, maxWidth: layout.maxContentWidth, width: '100%' },
  bottom: { gap: spacing.lg, paddingHorizontal: layout.screenPadding, paddingTop: spacing.md },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs },
  dot: { height: 8, borderRadius: radius.pill, backgroundColor: colors.action },
});
