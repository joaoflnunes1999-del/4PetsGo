/**
 * Rubber band at the end of a list (UX law 4, founder's plan of 02/12/2026), the curve iOS uses: the further you
 * pull, the less it follows; never more than the viewport. `pulled` in points, `dimension` = viewport height. Pure.
 */
export function rubberBand(pulled: number, dimension: number, constant = 0.55): number {
  if (pulled <= 0 || dimension <= 0) return 0;
  return (1 - 1 / ((pulled * constant) / dimension + 1)) * dimension;
}
