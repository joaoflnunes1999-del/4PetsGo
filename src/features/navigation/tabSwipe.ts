/**
 * Swipe between the tabs (founder's request of 16/12/2026): a swipe to the left opens the tab on the right, a swipe to
 * the right the tab on the left. One sky runs behind every tab: each tab has its own colour at the top, the cream at
 * the bottom is shared, and the colours melt into each other while the finger moves. Pure and tested.
 */

/** Movement before the gesture is read as horizontal or vertical. */
export const AXIS_SLOP = 12;
/** Release distance (in px) that changes the tab, or a quick flick. */
export const SWIPE_DISTANCE = 70;
export const FLICK_SPEED = 0.45; // px per ms
/** The sky moves slower than the finger: depth (parallax). */
export const SKY_PARALLAX = 0.35;

/** Only the bottom third of the screen starts a swipe between tabs (founder's request, 17/12/2026): banners and other sideways content above keep their own swipe. */
export const SWIPE_ZONE = 1 / 3;

/** Whether a touch at y (from the top) may start a swipe between tabs: in the bottom third, above the tab bar. */
export function inSwipeZone(y: number, height: number, bottomSpace: number): boolean {
  return y >= height - height * SWIPE_ZONE && y <= height - bottomSpace;
}

export type Axis = 'x' | 'y' | undefined;

/** Locks the gesture on its first clear direction; a mostly vertical one stays a scroll. */
export function lockAxis(dx: number, dy: number): Axis {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < AXIS_SLOP && ay < AXIS_SLOP) return undefined;
  return ax > ay * 1.4 ? 'x' : 'y';
}

/** Tab to open on release, or undefined to stay. dt: duration of the gesture in ms. */
export function swipeTarget(index: number, count: number, dx: number, dt: number): number | undefined {
  const fast = dt > 0 && Math.abs(dx) / dt >= FLICK_SPEED && Math.abs(dx) >= AXIS_SLOP * 2;
  if (Math.abs(dx) < SWIPE_DISTANCE && !fast) return undefined;
  const next = dx < 0 ? index + 1 : index - 1;
  return next >= 0 && next < count ? next : undefined;
}

/**
 * Live position of the sky while dragging, in tabs (index ± part of a tab), held back at both ends like a rubber band.
 */
export function dragProgress(index: number, count: number, dx: number, width: number): number {
  if (width <= 0) return index;
  const p = index - dx / width;
  if (p < 0) return p * 0.25;
  if (p > count - 1) return count - 1 + (p - (count - 1)) * 0.25;
  return p;
}

/** Content follows the finger a little, resisting more at the ends. */
export function dragOffset(index: number, count: number, dx: number): number {
  const atEnd = (dx > 0 && index === 0) || (dx < 0 && index === count - 1);
  return dx * (atEnd ? 0.12 : 0.3);
}

/**
 * The sky is wider than the screen: `width * (1 + (count - 1) * SKY_PARALLAX)`. Tab i's colour sits where the middle
 * of the screen is when tab i is shown. Returns the stop of each colour (0..1) and the sky width.
 */
export function skyLayout(count: number, width: number): { skyWidth: number; stops: number[] } {
  const step = width * SKY_PARALLAX;
  const skyWidth = width + Math.max(0, count - 1) * step;
  const stops = Array.from({ length: count }, (_, i) => (width / 2 + i * step) / skyWidth);
  return { skyWidth, stops };
}

/** Horizontal shift of the sky for a progress (in tabs). */
export function skyShift(progress: number, width: number): number {
  return -progress * width * SKY_PARALLAX;
}
