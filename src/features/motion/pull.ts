/**
 * Pull to refresh on the web app (founder's request of 08/12/2026: drag down on any tab refreshes it, as on the
 * iPhone). The finger (or a strong wheel pull at the top) stretches the list; past the threshold, a release refreshes.
 * Pure and tested.
 */
export const PULL_THRESHOLD = 70;
/** Where the list rests while the refresh runs (room for the spinner). */
export const PULL_HOLD = 56;

/** The release of a pull: refresh only past the threshold, never twice at once. */
export function releasePull(stretch: number, refreshing: boolean): 'refresh' | 'settle' {
  return !refreshing && stretch >= PULL_THRESHOLD ? 'refresh' : 'settle';
}

/** Spinner opacity while pulling (0 → 1 at the threshold). */
export function pullProgress(stretch: number): number {
  return Math.max(0, Math.min(1, stretch / PULL_THRESHOLD));
}
