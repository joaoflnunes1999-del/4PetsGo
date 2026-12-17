/**
 * The plans deck of the phone pricing table (founder's request of 17/12/2026): the cards stand in depth, the one in
 * front facing the member and the others turned and pushed back on each side, like a carousel seen from the front.
 * `d` is a card's distance from the front (card index − deck position, fractional while it turns).
 */
export type DeckPose = { shift: number; scale: number; rotate: number; opacity: number; z: number };

/** Where a card stands: `shift` is a fraction of the deck width, `rotate` degrees around the vertical axis. */
export function deckPose(d: number): DeckPose {
  'worklet';
  const a = Math.min(Math.abs(d), 1.5);
  return { shift: d * 0.2, scale: 1 - 0.12 * a, rotate: -d * 22, opacity: 1 - 0.4 * a, z: Math.round(100 - Math.abs(d) * 10) };
}

/** Card that comes to the front when the finger lifts: the nearest one, carried by a flick (`velocity` in cards/s). */
export function deckTarget(position: number, velocity: number, count: number): number {
  'worklet';
  return Math.min(count - 1, Math.max(0, Math.round(position - velocity * 0.2)));
}

/**
 * Motion rule 9: a drag past the first or the last card resists like a rubber band (the further, the less it
 * follows, never more than half a card) and the spring brings it back on release. Pure and tested.
 */
export function deckStretch(position: number, count: number): number {
  'worklet';
  const band = (over: number) => (1 - 1 / (over * 1.1 + 1)) * 0.5;
  if (position < 0) return -band(-position);
  if (position > count - 1) return count - 1 + band(position - (count - 1));
  return position;
}
