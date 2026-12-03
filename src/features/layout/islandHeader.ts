/**
 * Sign-up header as an island (founder's request, 03/12/2026): scrolling down the form, it contracts to the title
 * alone; scrolling up (or back at the top) brings the subtitle back, so nothing is lost. Like the site's island, a
 * direction only counts after a few points in the same direction (no flicker on small moves or bounces). Pure.
 */
export const ISLAND = { topZone: 24, minTravel: 12 };

export type IslandState = { compact: boolean; anchorY: number; lastY: number };

export const islandStart = (): IslandState => ({ compact: false, anchorY: 0, lastY: 0 });

export function islandOnScroll(s: IslandState, y: number): IslandState {
  const pos = Math.max(0, y);
  if (pos <= ISLAND.topZone) return { compact: false, anchorY: pos, lastY: pos };
  // The anchor is where the finger last turned: travel is measured from there.
  const down = pos > s.lastY;
  const wasDown = s.lastY >= s.anchorY;
  const anchorY = down === wasDown ? s.anchorY : s.lastY;
  const travel = pos - anchorY;
  const compact = travel >= ISLAND.minTravel ? true : travel <= -ISLAND.minTravel ? false : s.compact;
  return { compact, anchorY, lastY: pos };
}
