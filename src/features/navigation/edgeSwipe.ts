/**
 * Swipe from the left edge to go back on the web app (founder's request of 08/12/2026), as the iPhone does natively.
 * Pure and tested.
 */
export const EDGE_WIDTH = 24;
export const SWIPE_DISTANCE = 80;

/** A touch that starts this close to the left edge may become a back swipe. */
export function startsAtEdge(x: number): boolean {
  return x >= 0 && x <= EDGE_WIDTH;
}

/** The release: back after a mostly horizontal swipe to the right, long enough. */
export function isBackSwipe(dx: number, dy: number): boolean {
  return dx >= SWIPE_DISTANCE && Math.abs(dy) < dx * 0.6;
}

/** Tab roots have no page before them: the swipe does nothing there. */
const TAB_ROOTS = new Set(['/', '/pets', '/search', '/missions', '/profile', '/feed', '/agenda', '/statistics', '/welcome', '/intro']);
export function canSwipeBack(path: string): boolean {
  const p = path.split('?')[0].replace(/\/+$/, '') || '/';
  return !TAB_ROOTS.has(p);
}
