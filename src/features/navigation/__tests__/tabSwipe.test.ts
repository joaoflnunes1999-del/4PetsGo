import { dragOffset, inSwipeZone, dragProgress, lockAxis, skyLayout, skyShift, swipeTarget, SKY_PARALLAX } from '../tabSwipe';

describe('tab swipe', () => {
  it('starts only in the bottom third of the screen, above the tab bar', () => {
    expect(inSwipeZone(300, 900, 100)).toBe(false);
    expect(inSwipeZone(599, 900, 100)).toBe(false);
    expect(inSwipeZone(600, 900, 100)).toBe(true);
    expect(inSwipeZone(790, 900, 100)).toBe(true);
    expect(inSwipeZone(850, 900, 100)).toBe(false);
  });

  it('locks the axis on the first clear direction', () => {
    expect(lockAxis(5, 4)).toBeUndefined();
    expect(lockAxis(30, 6)).toBe('x');
    expect(lockAxis(-30, 10)).toBe('x');
    expect(lockAxis(14, 20)).toBe('y');
  });

  it('opens the tab on the right after a swipe to the left, and back', () => {
    expect(swipeTarget(0, 4, -90, 400)).toBe(1);
    expect(swipeTarget(2, 4, 90, 400)).toBe(1);
  });

  it('stays at both ends and for a short slow swipe', () => {
    expect(swipeTarget(0, 4, 120, 300)).toBeUndefined();
    expect(swipeTarget(3, 4, -120, 300)).toBeUndefined();
    expect(swipeTarget(1, 4, -40, 600)).toBeUndefined();
  });

  it('changes tab on a quick flick', () => {
    expect(swipeTarget(1, 4, -40, 60)).toBe(2);
  });

  it('follows the finger and resists at the ends', () => {
    expect(dragProgress(1, 4, -195, 390)).toBeCloseTo(1.5);
    expect(dragProgress(0, 4, 390, 390)).toBeCloseTo(-0.25);
    expect(dragOffset(1, 4, -100)).toBeCloseTo(-30);
    expect(dragOffset(0, 4, 100)).toBeCloseTo(12);
  });

  it('puts each colour in the middle of the screen when its tab is shown', () => {
    const w = 390;
    const { skyWidth, stops } = skyLayout(4, w);
    expect(skyWidth).toBeCloseTo(w + 3 * w * SKY_PARALLAX);
    stops.forEach((s, i) => {
      // centre of the screen, in sky coordinates, once shifted for tab i
      expect((w / 2 - skyShift(i, w)) / skyWidth).toBeCloseTo(s);
    });
  });
});
