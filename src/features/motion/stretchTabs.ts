/**
 * Tabs whose pill stretches (30/12/2026, mock-up approved): the leading edge leaves first on a quick spring, the
 * trailing edge follows on a slower one, so the pill stretches on the way and gathers on arrival (motion rule 8).
 */
export const LEAD_SPRING = { damping: 22, stiffness: 520, mass: 0.6 } as const;
export const TRAIL_SPRING = { damping: 17, stiffness: 170, mass: 0.8 } as const;

export type Edges = { left: number; right: number };

/** Which edge leads when the pill goes from `from` to `to`: the one on the side it travels to. */
export function edgeSprings(from: Edges, to: Edges): { left: typeof LEAD_SPRING | typeof TRAIL_SPRING; right: typeof LEAD_SPRING | typeof TRAIL_SPRING } {
  const forward = to.left + to.right >= from.left + from.right;
  return forward ? { left: TRAIL_SPRING, right: LEAD_SPRING } : { left: LEAD_SPRING, right: TRAIL_SPRING };
}
