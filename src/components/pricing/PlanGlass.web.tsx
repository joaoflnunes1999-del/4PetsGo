import { StyleSheet, View } from 'react-native';

import { GlassCard } from '@/components/liquid-glass';
import { themeMode } from '@/theme';

/**
 * Web beta (23/12/2026): the glass of a price card is Liquid Glass UI's GlassCard (frosts and bends what slides behind,
 * answers it so the text stays readable): the highlighted plan in the brand's forest green glass, the others clear.
 */
export function PlanGlass({ hot, radius }: { hot: boolean; radius: number }) {
  const night = themeMode() === 'dark';
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <GlassCard
        className="absolute inset-0"
        style={{ borderRadius: radius }}
        tintColor={hot ? '#24573Ae0' : night ? '#1B3324b3' : '#ffffff8c'}
        tintAmount={hot ? 'default' : 'clear'}
      />
    </View>
  );
}

export const planGround = false;
