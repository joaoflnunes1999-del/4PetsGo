/**
 * Showcase pages, felt design (mockups approved on 21/12/2026): one framed illustration per page. On a phone the
 * frame sits above the words; on a computer (wide landscape web window) the frame is on the left and the words on the
 * right. The frame keeps its proportions and shrinks on short screens. Pure and tested.
 */

/** Below this width (or in portrait), the phone layout. */
export const TWO_COLUMNS_MIN_WIDTH = 1024;

/** White border of the frame, in points. */
export const FRAME_BORDER = 6;

export const twoColumns = (width: number, height: number, isWeb: boolean) => isWeb && width >= TWO_COLUMNS_MIN_WIDTH && width > height;

/**
 * Scale of a frame (`w` × `h` points at scale 1, border not included) so that it fits `area` with `margin` points
 * around it, never above `max` and never below 0.4.
 */
export function frameScale(frame: { w: number; h: number }, area: { width: number; height: number }, max: number, margin = 24): number {
  const outer = 2 * FRAME_BORDER;
  const s = Math.min(max, (area.width - 2 * margin) / (frame.w + outer), (area.height - margin) / (frame.h + outer));
  return Math.max(0.4, s);
}

/** Progress of the chapter ring (0 → 1) for a scroll position: chapter n of `count` fills n / count. */
export function chapterProgress(offset: number, pageWidth: number, count: number): number {
  'worklet';
  const page = pageWidth > 0 ? offset / pageWidth : 0;
  return Math.min(1, Math.max(1 / count, (page + 1) / count));
}
