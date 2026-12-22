import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { Platform, StyleSheet, View } from 'react-native';

import { glass, themeMode } from '@/theme';

const NATIVE_GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable();
const webBlur = Platform.OS === 'web' ? ({ backdropFilter: 'blur(16px) saturate(170%)', WebkitBackdropFilter: 'blur(16px) saturate(170%)' } as object) : null;

/**
 * Liquid glass behind a floating control (founder's request of 22/12/2026, look of liquidglass.onemorethink.dev; that
 * kit is WebGL for browsers only, so nothing of it is copied). First child of a rounded host without a background:
 * Apple's own Liquid Glass on iOS 26, a live blur elsewhere, with a bright rim. Only for the few controls that float
 * over content: each one repaints what is behind it. Glass is only for bars and buttons (founder's rule of 22/12/2026):
 * cards and windows stay opaque. `interactive`: Apple's glass reacts to the finger (buttons).
 */
export function Glass({ radius, fill = glass.fill, interactive }: { radius: number; fill?: string; interactive?: boolean }) {
  const shape = { borderRadius: radius };
  if (NATIVE_GLASS) return <GlassView style={[StyleSheet.absoluteFill, shape]} glassEffectStyle="regular" tintColor={fill} colorScheme={themeMode()} isInteractive={interactive} pointerEvents="none" />;
  return (
    <View style={[StyleSheet.absoluteFill, shape, styles.clip, webBlur]} pointerEvents="none">
      {Platform.OS === 'web' ? null : <BlurView intensity={40} tint={themeMode()} style={StyleSheet.absoluteFill} />}
      <View style={[StyleSheet.absoluteFill, shape, { backgroundColor: fill, boxShadow: glass.rim }]} />
    </View>
  );
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
