/**
 * Motion rule 2 (17/12/2026): a field in error shakes briefly sideways, on top of turning red. The offsets (pt) and
 * the time of each step: 6 steps of 60 ms, 360 ms in all, getting smaller like a real shake. Pure and tested.
 */
export const SHAKE_OFFSETS = [-8, 8, -6, 6, -3, 0] as const;
export const SHAKE_STEP_MS = 60;

/** Whether a new error should shake the field: an error appears, or another error replaces it. */
export function shouldShake(previous: unknown, next: unknown): boolean {
  return !!next && next !== previous;
}
