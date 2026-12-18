import { Image, type ImageContentFit, type ImageSource } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type ImageStyle, type StyleProp } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { colors, themedStyles } from '@/theme';

type Props = {
  source: ImageSource | string | number | null | undefined;
  /** Size and corners of the picture (width, height, borderRadius…). */
  style?: StyleProp<ImageStyle>;
  contentFit?: ImageContentFit;
  recyclingKey?: string;
  accessibilityLabel?: string;
  testID?: string;
};

const REVEAL_MS = 520;

/**
 * A picture that appears through a mask (UX law 5, founder's plan of 02/12/2026): once loaded, a rounded window
 * opens from the centre to the full frame while the picture settles from a light zoom. Until then, a soft green
 * ground (never a grey box). "Reduce motion": a short fade.
 */
export function RevealImage({ source, style, contentFit = 'cover', recyclingKey, accessibilityLabel, testID }: Props) {
  const reduced = useReducedMotion();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const p = useSharedValue(0);
  const flat = StyleSheet.flatten(style) ?? {};
  const corner = typeof flat.borderRadius === 'number' ? flat.borderRadius : 0;
  const start = Math.min(box.w, box.h) / 2;

  const mask = useAnimatedStyle(() => {
    const v = p.get();
    if (reduced) return { opacity: v };
    return {
      opacity: Math.min(1, v * 2.2),
      borderRadius: start + (corner - start) * v,
      transform: [{ scale: 0.6 + 0.4 * v }],
    };
  });
  const picture = useAnimatedStyle(() => (reduced ? {} : { transform: [{ scale: 1.14 - 0.14 * p.get() }] }));

  return (
    <View
      style={[style as never, styles.ground]}
      onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      testID={testID}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.clip, mask]}>
        <Animated.View style={[StyleSheet.absoluteFill, picture]}>
          <Image
            source={source}
            style={StyleSheet.absoluteFill}
            contentFit={contentFit}
            recyclingKey={recyclingKey}
            onLoad={() => p.set(withTiming(1, { duration: reduced ? 160 : REVEAL_MS, easing: Easing.bezier(0.16, 1, 0.3, 1) }))}
          />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = themedStyles(() => ({
  ground: { backgroundColor: colors.brandSurface, overflow: 'hidden' },
  clip: { overflow: 'hidden' },
}));
