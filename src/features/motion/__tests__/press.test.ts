import { pressScale } from '../press';

describe('pressScale (UX law 1)', () => {
  it('a small icon dips clearly, a wide card only breathes', () => {
    expect(pressScale(44)).toBe(0.94);
    expect(pressScale(343)).toBeCloseTo(0.985, 3);
    expect(pressScale(1200)).toBe(0.985);
  });
  it('a medium button moves about 5 pt', () => {
    expect(343 * (1 - pressScale(343))).toBeLessThanOrEqual(6);
    expect(200 * (1 - pressScale(200))).toBeCloseTo(5, 0);
  });
  it('unknown width: a sensible default', () => {
    expect(pressScale(0)).toBe(0.96);
  });
});
