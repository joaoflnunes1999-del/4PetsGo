import { rubberBand } from '../rubber';

describe('rubberBand (UX law 4)', () => {
  it('follows less and less', () => {
    const a = rubberBand(100, 800);
    const b = rubberBand(200, 800);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(100);
    expect(b - a).toBeLessThan(a); // the second 100 pt move less than the first
  });
  it('never more than the viewport', () => {
    expect(rubberBand(100000, 800)).toBeLessThan(800);
  });
  it('nothing for no pull', () => {
    expect(rubberBand(0, 800)).toBe(0);
    expect(rubberBand(-20, 800)).toBe(0);
  });
});
