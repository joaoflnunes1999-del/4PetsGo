import { CENTRE_MAX, CENTRE_SHARE, HEADROOM, ROW_HEIGHT, happyPetsWidth } from '../welcomeFit';

const centreOf = (width: number) => Math.min(CENTRE_MAX, width * CENTRE_SHARE);

describe('happyPetsWidth (entry screen)', () => {
  it('a tall phone keeps the full-size bubbles', () => {
    expect(happyPetsWidth({ screenHeight: 844, arcHeight: 300, topHeight: 260, overlap: 40, maxWidth: 359 })).toBe(359);
  });

  it('a low laptop window (founder report: 1231 × 736) shrinks them so the tagline stays readable', () => {
    const input = { screenHeight: 736, arcHeight: 330, topHeight: 300, overlap: 40, maxWidth: 390 };
    const width = happyPetsWidth(input);
    expect(width).toBeGreaterThan(0);
    expect(width).toBeLessThan(390);
    // the row never needs more height than what is left
    expect(centreOf(width) * ROW_HEIGHT + HEADROOM).toBeLessThanOrEqual(input.screenHeight - input.arcHeight - input.topHeight + input.overlap + 0.001);
  });

  it('hides them when there is no room at all', () => {
    expect(happyPetsWidth({ screenHeight: 560, arcHeight: 330, topHeight: 280, overlap: 40, maxWidth: 390 })).toBe(0);
  });
});
