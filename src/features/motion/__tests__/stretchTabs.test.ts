import { edgeSprings, LEAD_SPRING, TRAIL_SPRING } from '../stretchTabs';

describe('edgeSprings', () => {
  it('lets the right edge lead when the pill moves right', () => {
    expect(edgeSprings({ left: 0, right: 80 }, { left: 100, right: 180 })).toEqual({ left: TRAIL_SPRING, right: LEAD_SPRING });
  });
  it('lets the left edge lead when the pill moves left', () => {
    expect(edgeSprings({ left: 100, right: 180 }, { left: 0, right: 80 })).toEqual({ left: LEAD_SPRING, right: TRAIL_SPRING });
  });
  it('uses springs a finger can redirect: the leading one is stiffer', () => {
    expect(LEAD_SPRING.stiffness).toBeGreaterThan(TRAIL_SPRING.stiffness);
  });
});
