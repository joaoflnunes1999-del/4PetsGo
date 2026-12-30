/**
 * The « J'aime » heart that fills like a glass of water (founder's request of 30/12/2026, mock-up approved): red
 * rises from the tip in under a second with two waves that calm down at the top, then the heart beats once. A
 * second tap empties it twice as fast. Pure helpers, shared by the component and its tests.
 */
export const FILL_MS = 850;
export const EMPTY_MS = FILL_MS / 2;
/** The heart spans y 4.5 → 20.5 in its 24-unit box. */
const TOP = 4;
const BOTTOM = 21;

/** Wave height for a fill level: strong at the start, calm on arrival, none when empty or full. */
export function waveAmplitude(level: number): number {
  'worklet';
  if (level <= 0 || level >= 1) return 0;
  return 1.4 * Math.pow(1 - level, 1.4) + 0.15;
}

/**
 * The closed SVG path of one wave at a fill level, in the heart's 24-unit box. `lead` raises it a little (the second,
 * paler wave runs slightly ahead); `phase` shifts the crests, so they travel while the level rises.
 */
export function wavePath(level: number, lead: number, phase: number): string {
  'worklet';
  const amp = waveAmplitude(level);
  const y = BOTTOM - (BOTTOM - TOP + 1) * Math.min(1, level + (amp > 0 ? lead * (amp / 1.55) : 0));
  let d = `M-2 26 L-2 ${y.toFixed(2)}`;
  for (let x = -2; x <= 26; x += 1) d += ` L${x} ${(y + Math.sin(x / 3.2 + phase) * amp).toFixed(2)}`;
  return `${d} L26 26 Z`;
}

export const HEART_PATH = 'M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z';
