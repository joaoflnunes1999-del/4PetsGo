import { deckPose, deckStretch, deckTarget } from '../deck';

describe('plans deck', () => {
  it('faces the front card, turns and pushes back the others', () => {
    expect(deckPose(0)).toEqual({ shift: 0, scale: 1, rotate: -0, opacity: 1, z: 100 });
    const left = deckPose(-1);
    const right = deckPose(1);
    expect(left.rotate).toBe(22);
    expect(right.rotate).toBe(-22);
    expect(right.scale).toBeCloseTo(0.88);
    expect(right.opacity).toBeCloseTo(0.6);
    expect(right.z).toBeLessThan(100);
    expect(left.shift).toBeLessThan(0);
    expect(deckPose(2).scale).toBeCloseTo(0.82);
  });

  it('settles on the nearest card, a flick goes one further', () => {
    expect(deckTarget(1.3, 0, 3)).toBe(1);
    expect(deckTarget(1.3, -2, 3)).toBe(2);
    expect(deckTarget(0.2, 3, 3)).toBe(0);
    expect(deckTarget(2.4, -5, 3)).toBe(2);
  });
});

describe('deckStretch (motion rule 9)', () => {
  it('follows the finger between the cards', () => {
    expect(deckStretch(1.4, 3)).toBe(1.4);
  });
  it('resists past the ends, never more than half a card', () => {
    expect(deckStretch(-0.3, 3)).toBeLessThan(0);
    expect(deckStretch(-0.3, 3)).toBeGreaterThan(-0.3);
    expect(deckStretch(-50, 3)).toBeGreaterThan(-0.5);
    expect(deckStretch(2.3, 3)).toBeGreaterThan(2);
    expect(deckStretch(2.3, 3)).toBeLessThan(2.3);
  });
});
