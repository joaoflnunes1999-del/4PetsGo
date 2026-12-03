/**
 * "Grow the element instead of changing screen" (UX law 2, founder's plan of 02/12/2026): the tapped photo or card
 * grows from where it is to where the next screen shows it. Pure geometry, tested.
 */
export type Rect = { x: number; y: number; width: number; height: number };

/** Where a photo of `w × h` sits in a `screenW × screenH` viewer that shows it whole ("contain"), centred. */
export function containRect(w: number | undefined, h: number | undefined, screenW: number, screenH: number): Rect {
  const ratio = w && h && w > 0 && h > 0 ? w / h : 1;
  let width = screenW;
  let height = width / ratio;
  if (height > screenH) {
    height = screenH;
    width = height * ratio;
  }
  return { x: (screenW - width) / 2, y: (screenH - height) / 2, width, height };
}

/** The whole screen. */
export const screenRect = (screenW: number, screenH: number): Rect => ({ x: 0, y: 0, width: screenW, height: screenH });

/** A point of the way between two rectangles, `t` from 0 to 1. */
export function lerpRect(a: Rect, b: Rect, t: number): Rect {
  const k = Math.max(0, Math.min(1, t));
  return {
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
    width: a.width + (b.width - a.width) * k,
    height: a.height + (b.height - a.height) * k,
  };
}

/** A usable rectangle (measured on screen, not empty). */
export const isRect = (r: Partial<Rect> | undefined): r is Rect =>
  !!r && [r.x, r.y, r.width, r.height].every((v) => typeof v === 'number' && Number.isFinite(v)) && r.width! > 0 && r.height! > 0;
