/**
 * Room for the happy pets on the entry screen (founder's report, 02/12/2026: on a low window the bubbles covered
 * the tagline under the logo). The logo and its tagline always come first; the pets take only the height left
 * between the tagline and the cream arc, and are hidden when that is too little. Pure and tested.
 */
export const CENTRE_SHARE = 0.36; // the cat's share of the row width (components/intro/HappyPets)
export const CENTRE_MAX = 136; // largest cat bubble, in points
export const ROW_HEIGHT = 1.4; // row height in cat sizes (the "Coucou !" bubble on top included)
export const MIN_CENTRE = 52; // below this the bubbles are not shown (only on very small windows)
export const HEADROOM = 40; // above the row: the little hearts rise there (never onto the tagline)
export const SHORT_HEADROOM = 22; // the same on short screens (hearts rise less)
/** Below this height the entry screen is "short": one-line tagline, smaller logo, pets sinking deeper into the arc. */
export const SHORT_SCREEN = 760;
/** Below this height the tagline fits on one line. */
export const ONE_LINE_TAGLINE = 700;

export function happyPetsWidth(input: {
  /** Screen height. */
  screenHeight: number;
  /** Height taken by the arc with the buttons (measured). */
  arcHeight: number;
  /** Height the logo and the tagline need, top padding included. */
  topHeight: number;
  /** How far the pets may sink into the arc's empty top. */
  overlap: number;
  /** Widest row allowed by the screen width. */
  maxWidth: number;
  /** Room kept above the row for the rising hearts (smaller on short screens). */
  headroom?: number;
}): number {
  const room = input.screenHeight - input.arcHeight - input.topHeight + input.overlap;
  const centre = Math.min(CENTRE_MAX, input.maxWidth * CENTRE_SHARE, (room - (input.headroom ?? HEADROOM)) / ROW_HEIGHT);
  if (centre < MIN_CENTRE) return 0;
  return Math.min(input.maxWidth, centre / CENTRE_SHARE);
}
