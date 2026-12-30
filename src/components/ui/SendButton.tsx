import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { BAR_HEIGHT, DONE_HOLD_MS, FLATTEN_MS, PENDING_LEVEL, PENDING_MS } from '@/features/motion/sendBar';
import { useT } from '@/i18n';
import { colors, gradients, radius, shadow, spacing, themedStyles } from '@/theme';

import { useConcentricRadius } from './Concentric';
import { Icon } from './Icon';
import { Tappable } from './Tappable';
import { Text } from './Text';

type Props = {
  label: string;
  /** The real work: the bar fills while it runs and finishes when it answers. */
  onSend: () => Promise<{ ok: boolean }>;
  /** After « Envoyé » (the screen usually moves on). */
  onDone: () => void;
  disabled?: boolean;
  testID?: string;
};

const HEIGHT = 52;

/**
 * The main action that becomes a progress bar (founder's request of 30/12/2026, mock-up approved; replaces the
 * spinner of « Envoyer ma demande »): tapped, the terracotta button flattens into a 6 pt bar, the bar fills while
 * the request travels (to 85 % at most until the server answers), then it swells back into « Envoyé » with a tick
 * before the screen moves on. An error swells it back to its label. Transform and opacity only; taps are ignored
 * meanwhile; each state is announced to screen readers.
 */
export function SendButton({ label, onSend, onDone, disabled, testID }: Props) {
  const t = useT();
  const reduced = useReducedMotion();
  const corner = useConcentricRadius(radius.md);
  const [phase, setPhase] = useState<'idle' | 'sending' | 'done'>('idle');
  const [width, setWidth] = useState(0);
  const flat = useSharedValue(0);
  const fill = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const press = async () => {
    if (phase !== 'idle' || disabled) return;
    setPhase('sending');
    fill.set(0);
    flat.set(reduced ? 1 : withTiming(1, { duration: FLATTEN_MS, easing: Easing.inOut(Easing.cubic) }));
    fill.set(withTiming(PENDING_LEVEL, { duration: reduced ? 0 : PENDING_MS, easing: Easing.out(Easing.cubic) }));
    const res = await onSend();
    if (!res.ok) {
      flat.set(reduced ? 0 : withSpring(0, { damping: 16, stiffness: 260 }));
      setPhase('idle');
      return;
    }
    fill.set(withTiming(1, { duration: reduced ? 0 : 220 }, (ok) => {
      if (ok) flat.set(reduced ? 0 : withSpring(0, { damping: 14, stiffness: 240 }));
    }));
    timer.current = setTimeout(() => setPhase('done'), reduced ? 0 : 260);
    timer.current = setTimeout(onDone, (reduced ? 0 : 260) + DONE_HOLD_MS);
  };

  // The body squashes to the bar's height and fades into it; the label goes first.
  const body = useAnimatedStyle(() => ({ opacity: 1 - flat.get() * 0.999, transform: [{ scaleY: 1 - flat.get() * (1 - BAR_HEIGHT / HEIGHT) }] }));
  const label$ = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, flat.get() * 2.5), transform: [{ scale: 1 - flat.get() * 0.3 }] }));
  const track = useAnimatedStyle(() => ({ opacity: Math.min(1, flat.get() * 1.6) }));
  const clip = useAnimatedStyle(() => ({ transform: [{ translateX: (fill.get() - 1) * width }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - fill.get()) * width }] }));

  const announce = phase === 'sending' ? t('Envoi de votre demande…') : phase === 'done' ? t('Demande envoyée.') : '';

  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: phase !== 'idle' }}
      disabled={disabled}
      onPress={() => void press()}
      noSpring={phase !== 'idle'}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.root, disabled ? styles.disabled : null]}
      testID={testID}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.body, { borderRadius: corner }, phase === 'idle' && !disabled ? shadow.action : null, body]}>
        <LinearGradient colors={gradients.action} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: corner }]} />
      </Animated.View>
      <Animated.View style={[styles.track, track]} pointerEvents="none">
        {width ? (
          <Animated.View style={[styles.clip, clip]}>
            <Animated.View style={[styles.fill, { width }, back]} />
          </Animated.View>
        ) : null}
      </Animated.View>
      <Animated.View style={[styles.content, label$]} pointerEvents="none">
        {phase === 'done' ? <Icon name="check" size={20} color="textInverse" /> : null}
        <Text variant="button" color="textInverse">
          {phase === 'done' ? 'Envoyé' : label}
        </Text>
      </Animated.View>
      <View style={styles.live} accessibilityLiveRegion="polite" aria-live="polite">
        <Text variant="caption" raw>
          {announce}
        </Text>
      </View>
    </Tappable>
  );
}

const styles = themedStyles(() => ({
  root: { alignSelf: 'stretch', minHeight: HEIGHT, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.35 },
  body: { backgroundColor: colors.action },
  track: { position: 'absolute', left: 0, right: 0, top: (HEIGHT - BAR_HEIGHT) / 2, height: BAR_HEIGHT, borderRadius: BAR_HEIGHT / 2, backgroundColor: colors.border, overflow: 'hidden' },
  clip: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, overflow: 'hidden', borderRadius: BAR_HEIGHT / 2 },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: colors.action, borderRadius: BAR_HEIGHT / 2 },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xl },
  live: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
}));
