import { LENS_MAX_STRETCH, lensStretch } from '../lens';
import { GLASS_PRESS_SCALE, PRESS_SCALE } from '../press';

describe('lensStretch', () => {
  it('is 1 at rest and before the bar is measured', () => {
    expect(lensStretch(40, 40, 100)).toBe(1);
    expect(lensStretch(0, 200, 0)).toBe(1);
  });
  it('grows with the distance left, either way', () => {
    expect(lensStretch(0, 60, 100)).toBeCloseTo(1.2);
    expect(lensStretch(60, 0, 100)).toBeCloseTo(1.2);
  });
  it('never stretches more than the maximum', () => {
    expect(lensStretch(0, 1000, 100)).toBe(1 + LENS_MAX_STRETCH);
  });
});

describe('press scales', () => {
  it('glass swells, everything else goes down', () => {
    expect(GLASS_PRESS_SCALE).toBeGreaterThan(1);
    expect(PRESS_SCALE).toBeLessThan(1);
  });
});
