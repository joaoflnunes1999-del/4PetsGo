import { interpolate } from 'react-native-reanimated';

/** Progress (0 → 1) of one step that starts at `from` and ends at `to` on a 0 → 1 timeline. */
export function step(t: number, from: number, to: number): number {
  'worklet';
  return interpolate(t, [from, to], [0, 1], 'clamp');
}
