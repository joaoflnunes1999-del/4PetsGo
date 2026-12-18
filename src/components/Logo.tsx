import { Image } from 'expo-image';
import { View } from 'react-native';

import { colors, shadow, themedStyles } from '@/theme';

/**
 * Official logo (v6, 02/12/2026): the rounded mint tile with the cream house and paw, "4Pets" in forest
 * and "Go" in cream. The tile already carries the wordmark.
 */
export function Logo({ size = 120 }: { size?: number; wordmark?: boolean }) {
  return (
    <View style={[styles.wrap, { width: size, height: size, borderRadius: size * 0.235 }]} accessibilityRole="image" accessibilityLabel="4PetsGo">
      <Image source={require('@/assets/images/logo-mark.png')} style={{ width: size, height: size }} contentFit="contain" />
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { ...shadow.card, backgroundColor: colors.welcomeBackground },
}));
