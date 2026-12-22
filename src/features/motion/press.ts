/**
 * How much a tappable element shrinks while pressed (UX law 1: "a button that reacts to the click"; motion rule 1 of
 * 17/12/2026: every button goes down to 0.97, whatever its size).
 */
export const PRESS_SCALE = 0.97;

/**
 * Glass controls swell instead (founder's request of 22/12/2026, plan approved the same day: like the liquid glass
 * of liquidglass.onemorethink.dev and iOS 26): bars' and buttons' glass grows to 1.08 under the finger.
 */
export const GLASS_PRESS_SCALE = 1.08;
/** Softer spring of the glass swell (damping ratio about 0.42, it wobbles a little as it settles). */
export const GLASS_PRESS = { damping: 9, stiffness: 320, mass: 0.6 } as const;

/** Spring of the press (snappy in, a little bounce out): shared by every tappable element. */
export const PRESS_IN = { damping: 22, stiffness: 520, mass: 0.6 } as const;
export const PRESS_OUT = { damping: 12, stiffness: 300, mass: 0.6 } as const;
