/**
 * How much a tappable element shrinks while pressed (UX law 1: "a button that reacts to the click"; motion rule 1 of
 * 17/12/2026: every button goes down to 0.97, whatever its size).
 */
export const PRESS_SCALE = 0.97;

/** Spring of the press (snappy in, a little bounce out): shared by every tappable element. */
export const PRESS_IN = { damping: 22, stiffness: 520, mass: 0.6 } as const;
export const PRESS_OUT = { damping: 12, stiffness: 300, mass: 0.6 } as const;
