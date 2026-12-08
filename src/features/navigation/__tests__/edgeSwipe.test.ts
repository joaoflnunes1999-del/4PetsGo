import { canSwipeBack, isBackSwipe, startsAtEdge } from '../edgeSwipe';

describe('swipe from the left edge to go back', () => {
  it('starts only at the left edge', () => {
    expect(startsAtEdge(5)).toBe(true);
    expect(startsAtEdge(60)).toBe(false);
  });
  it('needs a long, mostly horizontal swipe to the right', () => {
    expect(isBackSwipe(120, 20)).toBe(true);
    expect(isBackSwipe(50, 0)).toBe(false);
    expect(isBackSwipe(100, 90)).toBe(false);
    expect(isBackSwipe(-120, 0)).toBe(false);
  });
  it('does nothing on a tab root', () => {
    expect(canSwipeBack('/pets')).toBe(false);
    expect(canSwipeBack('/feed')).toBe(false);
    expect(canSwipeBack('/settings')).toBe(true);
    expect(canSwipeBack('/request/4PG-AB12')).toBe(true);
  });
});
