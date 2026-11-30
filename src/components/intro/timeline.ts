import { Easing, interpolate, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';

/** Progress (0 → 1) of one step that starts at `from` and ends at `to` on a 0 → 1 timeline. */
export function step(t: number, from: number, to: number): number {
  'worklet';
  return interpolate(t, [from, to], [0, 1], 'clamp');
}

/** Plays a looping timeline: 0 → 1 over `ms`, then again from 0. With reduced motion, it rests on `rest`. */
export function playLoop(t: SharedValue<number>, ms: number, reduced: boolean, rest = 0.7) {
  if (reduced) {
    t.value = rest;
    return;
  }
  t.value = 0;
  t.value = withRepeat(withTiming(1, { duration: ms, easing: Easing.linear }), -1, false);
}
