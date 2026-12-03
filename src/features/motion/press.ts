/**
 * How much a tappable element shrinks while pressed (UX law 1: "a button that reacts to the click"). The same
 * visual travel for every size: about 5 pt in total, never more than 6 %, never less than 1.5 %, so an icon
 * clearly dips and a wide card only breathes. Pure and tested.
 */
export function pressScale(width: number): number {
  if (!width || width <= 0) return 0.96;
  const shrink = Math.min(0.06, Math.max(0.015, 5 / width));
  return Math.round((1 - shrink) * 1000) / 1000;
}

/** Spring of the press (snappy in, a little bounce out): shared by every tappable element. */
export const PRESS_IN = { damping: 22, stiffness: 520, mass: 0.6 } as const;
export const PRESS_OUT = { damping: 12, stiffness: 300, mass: 0.6 } as const;
