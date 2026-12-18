import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { StyleSheet, View, type DimensionValue, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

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
}));
