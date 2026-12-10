import { PIN_GAP, pinOffsets } from '../pinSpread';

const at = (id: string, lat: number, lng: number) => ({ id, location: { lat, lng } });

describe('pinOffsets', () => {
  it('leaves a Pet Sitter alone at its place', () => {
    expect(pinOffsets([at('a', 46.12, 6.04), at('b', 46.2, 6.1)]).size).toBe(0);
  });
  it('puts two Pet Sitters of the same place side by side', () => {
    const o = pinOffsets([at('b', 46.12, 6.04), at('a', 46.12, 6.04)]);
    expect(o.get('a')).toEqual({ x: -PIN_GAP / 2, y: 0 });
    expect(o.get('b')).toEqual({ x: PIN_GAP / 2, y: 0 });
  });
  it('spreads more on a circle, never closer than the gap', () => {
    const o = [...pinOffsets([at('a', 1, 1), at('b', 1, 1), at('c', 1, 1), at('d', 1, 1)]).values()];
    expect(o).toHaveLength(4);
    for (let i = 0; i < o.length; i++)
      for (let j = i + 1; j < o.length; j++) expect(Math.hypot(o[i].x - o[j].x, o[i].y - o[j].y)).toBeGreaterThanOrEqual(PIN_GAP - 1);
  });
});
