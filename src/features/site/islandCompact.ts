/**
 * When the site's floating island folds to its small size, the same rule as the home page (site/landing.js): always
 * full near the top; further down, it folds after 28 px of scrolling down and opens again after 28 px back up,
 * counted from where the finger turned, so a small jitter never makes it flicker. The bounce past either end is ignored.
 */
export const ISLAND_TOP = 96;
export const ISLAND_MOVE = 28;

export type IslandScroll = { compact: boolean; anchorY: number; lastY: number; direction: -1 | 0 | 1 };

export const ISLAND_START: IslandScroll = { compact: false, anchorY: 0, lastY: 0, direction: 0 };

/** The island's state after the page scrolled to `y` (`maxY` = the furthest the page can scroll). */
export function nextIslandScroll(s: IslandScroll, y: number, maxY: number): IslandScroll {
  if (y <= ISLAND_TOP) return { compact: false, anchorY: y, lastY: y, direction: 0 };
  if (y > maxY) return s;
  const d = y > s.lastY ? 1 : y < s.lastY ? -1 : 0;
  if (d === 0) return s;
  const anchorY = d !== s.direction ? s.lastY : s.anchorY;
  const compact = Math.abs(y - anchorY) >= ISLAND_MOVE ? d > 0 : s.compact;
  return { compact, anchorY, lastY: y, direction: d };
}
