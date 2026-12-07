/**
 * Photos are made smaller before they are uploaded (cost audit, 03/12/2026): a phone photo of 3–5 MB becomes a JPEG
 * of about 200–400 KB, so each view downloads 10× less from Storage. Pure and tested.
 */
export const UPLOAD_MAX_SIDE = 1600;
export const UPLOAD_QUALITY = 0.72;

/** The size to resize to, or undefined when the photo is already small enough (never enlarged). */
export function fitWithin(width: number, height: number, max = UPLOAD_MAX_SIDE): { width: number; height: number } | undefined {
  if (!(width > 0 && height > 0) || Math.max(width, height) <= max) return undefined;
  const k = max / Math.max(width, height);
  return { width: Math.round(width * k), height: Math.round(height * k) };
}

/** Light thumbnail for the feed and the grids (07/12/2026): about 30 KB; the full photo loads only when opened. */
export const THUMB_MAX_SIDE = 480;
export const THUMB_QUALITY = 0.6;

/** Storage key of a photo's thumbnail: next to it, `…/<id>_t.jpg`. */
export const thumbPathOf = (path: string) => path.replace(/\.jpg$/i, '') + '_t.jpg';
