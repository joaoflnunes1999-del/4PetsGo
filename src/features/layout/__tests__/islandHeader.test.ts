import { islandOnScroll, islandStart, type IslandState } from '../islandHeader';

const run = (ys: number[], s: IslandState = islandStart()) => ys.reduce(islandOnScroll, s);

describe('sign-up header island', () => {
  it('contracts when the form scrolls down', () => {
    expect(run([10, 30, 50, 80]).compact).toBe(true);
  });
  it('opens again when scrolling up, without losing anything', () => {
    expect(run([10, 40, 80, 120, 100, 90]).compact).toBe(false);
  });
  it('ignores small moves back and forth', () => {
    expect(run([40, 80, 120, 116, 120, 114]).compact).toBe(true);
  });
  it('is always open near the top', () => {
    expect(run([40, 80, 120, 20]).compact).toBe(false);
    expect(run([-30]).compact).toBe(false);
  });
});
