import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { typography } from '@/theme';
import { Text, type TextProps } from './Text';

type Variant = keyof typeof typography;

/**
 * A label that always stays on one line: when it does not fit, its letters shrink just enough, never below 70 %
 * (founder's request of 26/12/2026: « Garde à domicile » on one line). The iPhone does it itself (adjustsFontSizeToFit);
 * the web has no such option, so the label's natural width is measured once on a hidden copy and the size follows.
 */
export function OneLineText({ children, variant = 'label', align = 'center', testID }: { children: string; variant?: Variant; align?: TextProps['align']; testID?: string }) {
  const base = typography[variant];
  const [room, setRoom] = useState(0);
  const [natural, setNatural] = useState(0);
  const scale = Platform.OS === 'web' && room > 0 && natural > room ? Math.max(MIN_SCALE, room / natural) : 1;
  return (
    <View style={styles.box} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
      <Text
        variant={variant}
        align={align}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={MIN_SCALE}
        style={scale < 1 ? { fontSize: base.fontSize * scale, lineHeight: base.lineHeight } : null}
        testID={testID}>
        {children}
      </Text>
      {Platform.OS === 'web' ? (
        <View style={styles.measure} aria-hidden>
          <Text variant={variant} numberOfLines={1} onLayout={(e) => setNatural(e.nativeEvent.layout.width)}>
            {children}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const MIN_SCALE = 0.7;
// The hidden copy sits in a very wide row, so it takes its own width, never the box's; the box clips it.
const MEASURE_ROOM = 4000;

const styles = StyleSheet.create({
  box: { alignSelf: 'stretch', overflow: 'hidden' },
  measure: { position: 'absolute', left: 0, top: 0, width: MEASURE_ROOM, flexDirection: 'row', opacity: 0, pointerEvents: 'none' },
});
