/**
 * Motion rule 1 (17/12/2026): what appears (dialogs, popovers, menus, banners) never grows from nothing: it starts a
 * little smaller and transparent, then settles. Pure values, shared by the app's components.
 */
export const APPEAR_FROM_SCALE = 0.96;
/** "Reduce motion": a short fade instead of the spring. */
export const APPEAR_FADE_MS = 120;
/** The spring of an appearance (quick, no visible bounce). */
export const APPEAR_SPRING = { damping: 24, stiffness: 320, mass: 0.8 } as const;
