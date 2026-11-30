import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Icon } from '@/components/ui';
import { colors } from '@/theme';

import { step as window } from './timeline';

const PRINTS = 7;
/**
 * In logo widths from its centre: a diagonal walk above the logo, on its left side (founder's request,
 * 04/12/2026), from beside the house up towards the top, clear of the spark on the right.
 */
const FROM = { x: -0.9, y: 0.05 };
const TO = { x: -0.12, y: -0.78 };
const ANGLE = Math.atan2(TO.y - FROM.y, TO.x - FROM.x);
/** A paw icon points up (-90°): turn it towards the direction of travel. */
const ROTATE = `${(ANGLE * 180) / Math.PI + 90}deg`;

function Print({ progress, index, size }: { progress: SharedValue<number>; index: number; size: number }) {
  const t = index / (PRINTS - 1);
  // Footsteps alternate left and right of the line.
  const side = index % 2 === 0 ? 1 : -1;
  const nx = -Math.sin(ANGLE) * side * 0.075;
  const ny = Math.cos(ANGLE) * side * 0.075;
  const cx = (FROM.x + (TO.x - FROM.x) * t + nx) * size;
  const cy = (FROM.y + (TO.y - FROM.y) * t + ny) * size;
  const printSize = size * 0.14;
  const appear = t * 0.55;
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    // Each print lands with a small pop, then fades away as the walk moves on.
    const inP = window(p, appear, appear + 0.05);
    const outP = window(p, appear + 0.12, appear + 0.42);
    return { opacity: 0.9 * inP * (1 - outP), transform: [{ translateX: cx }, { translateY: cy }, { rotate: ROTATE }, { scale: 0.6 + 0.4 * inP }] };
  });
  return (
    <Animated.View style={[styles.print, { width: printSize, height: printSize, marginLeft: -printSize / 2, marginTop: -printSize / 2 }, style]}>
      <Icon name="mci:paw" size={printSize} color={colors.cream} />
    </Animated.View>
  );
}

/**
 * Paw prints walking diagonally above the logo, on its left side, each one fading as the walk goes on
 * (founder's requests of 03/12 and 04/12/2026). `progress` runs from 0 to 1 for one crossing.
 */
export function PawTrail({ progress, size }: { progress: SharedValue<number>; size: number }) {
  return (
    <View style={styles.wrap} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: PRINTS }, (_, i) => (
        <Print key={i} progress={progress} index={i} size={size} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 },
  print: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
});
