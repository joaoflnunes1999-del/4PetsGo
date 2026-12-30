/** Elastic switch (30/12/2026): how far the thumb travels, and its rubber shapes on the way. */
export const SWITCH_TRAVEL = 20;
/** Stretched while crossing (wider, flatter), squashed on arrival (narrower, taller); volume roughly kept. */
export const SWITCH_STRETCH = { x: 1.42, y: 0.88 } as const;
export const SWITCH_SQUASH = { x: 0.82, y: 1.1 } as const;
/** Light spring with a small overshoot (UX motion rule 8). */
export const SWITCH_SPRING = { damping: 14, stiffness: 260, mass: 0.7 } as const;
