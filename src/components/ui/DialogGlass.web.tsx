import { StyleSheet, View } from 'react-native';

import { GlassCard } from '@/components/liquid-glass';
import { themeMode } from '@/theme';

/**
 * Web beta (23/12/2026): a centred dialog's window is a pane of Liquid Glass UI (GlassCard, as the kit's GlassDialog
 * draws its window), tinted enough to read forms on it; our Modal keeps Esc, the click outside and the focus.
 */
export function DialogGlass({ radius }: { radius: number }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <GlassCard className="absolute inset-0" style={{ borderRadius: radius }} tintColor={themeMode() === 'dark' ? '#0F1F15e6' : '#F2F7EEeb'} tintAmount="tinted" />
    </View>
  );
}

export const dialogGround = false;
