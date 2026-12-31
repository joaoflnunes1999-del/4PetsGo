/**
 * The entry screen's logo hand-off (founder's request of 30/12/2026): coming from 4petsgo.com, the logo starts where
 * the site's header showed its cream square (top left), glides to the centre of the screen, then settles in its place
 * on the entry screen. Coming from the showcase pages, it starts at the centre (where they left it).
 * Pure geometry: each pose is the translation and scale of the logo view, whose resting place is `slot`.
 */
export type Box = { x: number; y: number; w: number; h: number };
export type Pose = { x: number; y: number; scale: number };
export type SiteTile = { x: number; y: number; size: number };

/** Where the cream square sits in the logo image: centre (0–1 of the image) and width (share of the image width). */
export type TileShape = { cx: number; cy: number; w: number };

export const REST: Pose = { x: 0, y: 0, scale: 1 };
/** Size of the logo at the centre of the screen, before it settles. */
export const CENTRE_SCALE = 1.25;

/** `tile=x,y,size` from the site's link (CSS px, from the top left of the window); `fallback` for a plain link. */
export function parseSiteTile(value: string | undefined, fallback: SiteTile): SiteTile {
  const parts = (value ?? '').split(',').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n)) || parts[2] <= 0) return fallback;
  return { x: parts[0], y: parts[1], size: parts[2] };
}

/** The logo centred on the screen, a little larger. */
export function centrePose(slot: Box, screen: { w: number; h: number }): Pose {
  return { x: screen.w / 2 - (slot.x + slot.w / 2), y: screen.h / 2 - (slot.y + slot.h / 2), scale: CENTRE_SCALE };
}

/** The logo scaled and moved so that its cream square lies exactly on the site's square. */
export function sitePose(slot: Box, tile: SiteTile, shape: TileShape): Pose {
  const scale = tile.size / (slot.w * shape.w);
  // The view scales around its centre: the square's centre moves with the scale.
  const offX = (shape.cx - 0.5) * slot.w * scale;
  const offY = (shape.cy - 0.5) * slot.h * scale;
  return { x: tile.x - (slot.x + slot.w / 2) - offX, y: tile.y - (slot.y + slot.h / 2) - offY, scale };
}

/** Between two poses (t from 0 to 1). */
export function mixPose(a: Pose, b: Pose, t: number): Pose {
  'worklet';
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, scale: a.scale + (b.scale - a.scale) * t };
}

/**
 * One curved glide from `a` to `b` that passes through `mid` halfway (t = 0.5), with no stop there (founder's request,
 * 31/12/2026: from the site's corner to the centre and to its place, fluid and fast). A quadratic Bézier whose control
 * point is chosen so the curve goes through `mid`.
 */
export function curvePose(a: Pose, mid: Pose, b: Pose, t: number): Pose {
  'worklet';
  const u = 1 - t;
  const at = (s: number, m: number, e: number) => u * u * s + 2 * t * u * (2 * m - (s + e) / 2) + t * t * e;
  return { x: at(a.x, mid.x, b.x), y: at(a.y, mid.y, b.y), scale: at(a.scale, mid.scale, b.scale) };
}
