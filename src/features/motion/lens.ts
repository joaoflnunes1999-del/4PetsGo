/**
 * The glass lens of a tab bar (founder's request of 22/12/2026): it travels to the tab touched with a spring that
 * wobbles a little, and stretches sideways while it is still far from it.
 */
export const LENS_SPRING = { damping: 16, stiffness: 260, mass: 0.7 } as const;

/** Most the lens stretches while travelling (+30 %). */
export const LENS_MAX_STRETCH = 0.3;

/** Horizontal stretch of the lens at `x` on its way to `target` (1 at rest). */
export function lensStretch(x: number, target: number, width: number): number {
  'worklet';
  if (width <= 0) return 1;
  return 1 + Math.min(LENS_MAX_STRETCH, Math.abs(x - target) / (width * 3));
}
