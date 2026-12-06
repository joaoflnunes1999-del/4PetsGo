import { clubBadgePlacement, crownPlacement } from '../crown';

describe('crownPlacement', () => {
  it('places the crown on the rim, about 20° clockwise from the top, tilted 20°', () => {
    const p = crownPlacement(100);
    const centreX = p.left + p.crownSize / 2;
    expect(centreX).toBeCloseTo(50 + 50 * Math.sin((20 * Math.PI) / 180), 5); // right of the top centre
    expect(p.top).toBeLessThan(0); // overflows above the photo
    expect(p.rotateDeg).toBe(20);
  });
  it('scales with the avatar', () => {
    expect(crownPlacement(56).crownSize).toBe(26);
  });
});

describe('clubBadgePlacement', () => {
  it('puts the medal on the top-right rim, sized with the photo', () => {
    const p = clubBadgePlacement(100);
    expect(p.medal).toBe(38);
    expect(p.medalLeft + p.medal / 2).toBeGreaterThan(80);
    expect(p.medalTop + p.medal / 2).toBeLessThan(20);
    expect(p.crownSize).toBeGreaterThan(p.medal / 2);
  });
  it('keeps a readable medal on the small tab icon', () => {
    const p = clubBadgePlacement(26);
    expect(p.medal).toBe(14);
    expect(p.ring).toBe(2);
  });
});
