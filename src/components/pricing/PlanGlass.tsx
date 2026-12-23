import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { gradients } from '@/theme';

/** The glass behind a price card: the highlighted plan's green glass (others: the card's own frosted ground). PlanGlass.web.tsx: Liquid Glass UI's GlassCard. */
export function PlanGlass({ hot, radius }: { hot: boolean; radius: number }) {
  if (!hot) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { borderRadius: radius - 1.5, overflow: 'hidden' }]} pointerEvents="none">
      <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
      <LinearGradient colors={gradients.pricingHotGlass} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
    </View>
  );
}

/** The card's own ground: kept on the phone; the web beta's glass replaces it. */
export const planGround = true;
