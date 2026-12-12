import { concentricRadius, radius, spacing } from '@/theme';

describe('concentricRadius', () => {
  it('is the outer radius minus the space between, like Apple', () => {
    expect(concentricRadius(radius.lg, spacing.xs)).toBe(12);
    expect(concentricRadius(radius.xl, spacing.xs)).toBe(20);
  });

  it('never goes under 8 (founder’s minimum), nor under 0', () => {
    expect(concentricRadius(radius.lg, spacing.lg)).toBe(8);
    expect(concentricRadius(radius.xl, spacing.lg)).toBe(8);
    expect(concentricRadius(radius.xl, spacing.xl)).toBe(8);
    expect(concentricRadius(4, 20, 0)).toBe(0);
  });
});
