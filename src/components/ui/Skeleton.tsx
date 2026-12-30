import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { REVEAL_MS } from '@/features/motion/reveal';
import { colors, motion, radius, spacing, themedStyles } from '@/theme';

type Props = { width?: DimensionValue; height?: number; round?: boolean; style?: ViewStyle };

/**
 * The shape of what is coming, with a light sweep (UX law 9): instead of « Chargement… », the screen keeps its
 * layout and the content takes its place. Static with « Réduire les animations ».
 */
export function Skeleton({ width = '100%', height = 16, round, style }: Props) {
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => {
    if (reduced || !w) return;
    x.set(0);
    x.set(withRepeat(withTiming(1, { duration: motion.shimmer, easing: Easing.inOut(Easing.quad) }), -1, false));
  }, [reduced, w, x]);
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: -w + x.get() * w * 2 }] }));
  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[styles.base, { width, height, borderRadius: round ? height / 2 : radius.sm }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {reduced || !w ? null : (
        <Animated.View style={[StyleSheet.absoluteFill, sweep]}>
          <LinearGradient
            colors={[colors.skeletonClear, colors.skeletonShine, colors.skeletonClear]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}

/** A few lines of text in progress, the last one shorter. */
export function SkeletonLines({ lines = 3, testID }: { lines?: number; testID?: string }) {
  return (
    <View style={styles.lines} testID={testID} accessibilityLabel="Chargement" accessible>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? '60%' : '100%'} height={14} />
      ))}
    </View>
  );
}

const styles = themedStyles(() => ({
  base: { backgroundColor: colors.skeleton, overflow: 'hidden' },
  lines: { gap: spacing.sm },
  card: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface },
  cardLines: { flex: 1, gap: spacing.sm, justifyContent: 'center' },
  // Over the content, as wide and tall as it; the skeleton inside starts at the content's own left edge.
  reveal: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, overflow: 'hidden' },
  revealInner: { position: 'absolute', top: 0, left: 0, backgroundColor: colors.background },
  edge: { position: 'absolute', top: 0, bottom: 0, left: -24, width: 48 },
}));

/**
 * A card in progress: an optional round picture and one bar per line of the real card, each as long as that line
 * usually is (`lines`: widths), so the content lands where its shape was.
 */
export function SkeletonCard({ lines, avatar }: { lines: DimensionValue[]; avatar?: boolean }) {
  return (
    <View style={styles.card}>
      {avatar ? <Skeleton width={44} height={44} round /> : null}
      <View style={styles.cardLines}>
        {lines.map((w, i) => (
          <Skeleton key={i} width={w} height={i === 0 ? 16 : 12} />
        ))}
      </View>
    </View>
  );
}

type RevealProps = { loading: boolean; skeleton: ReactNode; children: ReactNode; testID?: string; /** The list's own spacing, for skeleton and content alike. */ style?: StyleProp<ViewStyle> };

/**
 * Loading that hands over (founder's request of 30/12/2026, mock-up approved; replaces the bare skeleton lines of
 * the lists): while loading, the grey skeleton with its light sweep; when the content arrives, the same sweep
 * crosses once more and reveals the real content from left to right, the skeleton laid exactly over it, so nothing
 * jumps. The skeleton is clipped by a container that only translates (motion rule 5). `aria-busy` while loading.
 * « Réduire les animations »: the content simply replaces the skeleton.
 */
export function LoadingReveal({ loading, skeleton, children, testID, style }: RevealProps) {
  const reduced = useReducedMotion();
  const [revealing, setRevealing] = useState(false);
  const [w, setW] = useState(0);
  const was = useRef(loading);
  const p = useSharedValue(0);
  useEffect(() => {
    if (was.current && !loading && !reduced) {
      setRevealing(true);
      p.set(0);
      p.set(withTiming(1, { duration: REVEAL_MS, easing: Easing.inOut(Easing.cubic) }, (ok) => ok && runOnJS(setRevealing)(false)));
    }
    was.current = loading;
  }, [loading, reduced, p]);
  const clip = useAnimatedStyle(() => ({ transform: [{ translateX: p.get() * w }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ translateX: -p.get() * w }] }));
  if (loading) {
    return (
      <View testID={testID} aria-busy accessibilityState={{ busy: true }} accessibilityLabel="Chargement" accessible style={style} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {skeleton}
      </View>
    );
  }
  return (
    <View aria-busy={false} onLayout={(e) => setW(e.nativeEvent.layout.width)} style={style}>
      {children}
      {revealing && w ? (
        <Animated.View style={[styles.reveal, clip]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Animated.View style={[styles.revealInner, { width: w }, style, back]}>{skeleton}</Animated.View>
          {/* The light sweep, riding on the edge that uncovers the content. */}
          <LinearGradient colors={[colors.skeletonClear, colors.skeletonShine, colors.skeletonClear]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.edge} />
        </Animated.View>
      ) : null}
    </View>
  );
}
