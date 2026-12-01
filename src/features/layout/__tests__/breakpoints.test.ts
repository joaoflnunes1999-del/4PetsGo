import { breakpointFor, contentMaxWidth, gridColumns, sideNavWidth } from '../breakpoints';

describe('responsive web layout', () => {
  it('never changes the iPhone app', () => {
    expect([320, 430, 1024, 2000].map((w) => breakpointFor(w, false))).toEqual(['phone', 'phone', 'phone', 'phone']);
  });

  it('picks phone, tablet or desktop on the web', () => {
    expect([390, 767, 768, 1199, 1200, 1920].map((w) => breakpointFor(w, true))).toEqual(['phone', 'phone', 'tablet', 'tablet', 'desktop', 'desktop']);
  });

  it('keeps the phone column, widens on larger screens', () => {
    expect(contentMaxWidth('phone')).toBe(560);
    expect(contentMaxWidth('phone', true)).toBe(560);
    expect(contentMaxWidth('tablet')).toBeLessThan(contentMaxWidth('tablet', true));
    expect(contentMaxWidth('desktop', true)).toBeGreaterThan(contentMaxWidth('tablet', true));
    expect(['phone', 'tablet', 'desktop'].map((b) => gridColumns(b as never))).toEqual([1, 2, 3]);
    expect(sideNavWidth('desktop')).toBeGreaterThan(sideNavWidth('tablet'));
  });
});
