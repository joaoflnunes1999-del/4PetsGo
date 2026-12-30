import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { DONE_PAUSE_MS, emptyTime, fillTime } from '@/features/motion/hold';
import { useT } from '@/i18n';
import { haptic } from '@/lib/haptics';
import { colors, radius, spacing, themedStyles } from '@/theme';

import { Icon } from './Icon';
import { Text } from './Text';

type Props = {
  label: string;
  onConfirm: () => void;
  /** `pill`: full width, 50 pt (sheets, story); `small`: a compact capsule (comments). */
  size?: 'pill' | 'small';
  /** On a photo (stories): the resting button is a dark glass capsule instead of a pale red one. */
  onDark?: boolean;
  /** Told when a hold starts and ends (the story viewer pauses meanwhile). */
  onHoldChange?: (holding: boolean) => void;
  testID?: string;
};

/**
 * A « Supprimer » that must be held (founder's request of 30/12/2026, mock-up approved; replaces a red confirm
 * button for deletions): while pressed, red fills it from left to right in 1.4 s and it reads « Maintenez »;
 * released too early, it empties twice as fast; at the end it reads « Supprimé » and the action runs. Mouse, finger
 * and keyboard (Space or Entrée held: react-native-web presses on those keys). The fill is a clipped copy of the
 * button, moved by translation only, so the label turns from red to white exactly under the advancing edge.
 * VoiceOver: the default action confirms at once (holding is hard with a screen reader).
 */
export function HoldToConfirm({ label, onConfirm, size = 'pill', onDark, onHoldChange, testID }: Props) {
  const t = useT();
  const [width, setWidth] = useState(0);
  const [state, setState] = useState<'idle' | 'holding' | 'done'>('idle');
  const p = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const finish = () => {
    setState('done');
    haptic('warning');
    timer.current = setTimeout(() => {
      onConfirm();
      // Ready again if it stays on screen (a sheet kept mounted).
      setState('idle');
      onHoldChange?.(false);
      p.set(0);
    }, DONE_PAUSE_MS);
  };
  const start = () => {
    if (state === 'done') return;
    setState('holding');
    onHoldChange?.(true);
    p.set(withTiming(1, { duration: fillTime(p.get()), easing: Easing.linear }, (ok) => ok && runOnJS(finish)()));
  };
  const stop = () => {
    if (state === 'done' || p.get() >= 1) return;
    setState('idle');
    onHoldChange?.(false);
    p.set(withTiming(0, { duration: emptyTime(p.get()), easing: Easing.linear }));
  };

  // Web keyboard: Space or Entrée held fills it, released empties it (key repeats are ignored).
  const isKey = (e: { key?: string }) => e.key === ' ' || e.key === 'Enter';
  const keys = {
    onKeyDown: (e: { key?: string; repeat?: boolean; preventDefault: () => void }) => {
      if (!isKey(e)) return;
      e.preventDefault();
      if (!e.repeat) start();
    },
    onKeyUp: (e: { key?: string; preventDefault: () => void }) => {
      if (!isKey(e)) return;
      e.preventDefault();
      stop();
    },
  } as object;

  const clip = useAnimatedStyle(() => ({ transform: [{ translateX: (p.get() - 1) * width }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - p.get()) * width }] }));
  const shown = state === 'holding' ? 'Maintenez' : state === 'done' ? 'Supprimé' : label;
  const small = size === 'small';

  const face = (filled: boolean) => (
    <View style={[styles.face, small ? styles.faceSmall : null, filled ? styles.filled : onDark ? styles.dark : styles.rest, { width: width || undefined }]}>
      {small ? null : <Icon name={state === 'done' ? 'check' : 'trash-2'} size={18} color={filled ? 'onDanger' : onDark ? 'textInverse' : 'danger'} />}
      <Text variant={small ? 'caption' : 'bodyStrong'} color={filled ? 'onDanger' : onDark ? 'textInverse' : 'danger'} numberOfLines={1}>
        {shown}
      </Text>
    </View>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(label)}
      accessibilityHint={t('Maintenez pour confirmer')}
      hitSlop={small ? 8 : undefined}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => state !== 'done' && finish()}
      onPressIn={start}
      onPressOut={stop}
      {...(Platform.OS === 'web' ? keys : null)}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[styles.root, small ? styles.rootSmall : null]}
      testID={testID}>
      {face(false)}
      {width ? (
        <Animated.View style={[styles.clip, clip]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Animated.View style={back}>{face(true)}</Animated.View>
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  root: { alignSelf: 'stretch', minHeight: 50, borderRadius: radius.pill, overflow: 'hidden', userSelect: 'none' },
  rootSmall: { alignSelf: 'flex-start', minHeight: 32 },
  face: { minHeight: 50, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.lg },
  faceSmall: { minHeight: 32, paddingHorizontal: spacing.md },
  rest: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: colors.danger },
  dark: { backgroundColor: colors.scanPill },
  filled: { backgroundColor: colors.danger, borderWidth: 1, borderColor: colors.danger },
  clip: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, overflow: 'hidden', borderRadius: radius.pill },
}));
