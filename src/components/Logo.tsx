import { Image } from 'expo-image';
import { View } from 'react-native';

import { shadow, themedStyles } from '@/theme';

/**
 * The logo's square (T3, founder's choice of 30/12/2026): the brown paw and its terracotta motion strokes in a warm cream
 * rounded square (`scripts/brand-assets.mjs`), on a soft shadow.
 */
export function Logo({ size = 120 }: { size?: number; wordmark?: boolean }) {
  return (
    <View style={[styles.wrap, { width: size, height: size, borderRadius: size * 0.28 }]} accessibilityRole="image" accessibilityLabel="4PetsGo">
      <Image source={require('@/assets/images/logo-mark.png')} style={{ width: size, height: size }} contentFit="contain" />
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { ...shadow.card },
}));
