import { containRect, isRect, lerpRect, screenRect } from '../expand';

describe('expand-in-place geometry (UX law 2)', () => {
  it('a landscape photo fills the width, centred', () => {
    expect(containRect(4000, 3000, 390, 844)).toEqual({ x: 0, y: (844 - 292.5) / 2, width: 390, height: 292.5 });
  });
  it('a portrait photo on a wide screen fills the height', () => {
    const r = containRect(3000, 4000, 1280, 800);
    expect(r.height).toBe(800);
    expect(r.width).toBe(600);
    expect(r.x).toBe(340);
  });
  it('unknown size: a centred square', () => {
    expect(containRect(undefined, undefined, 390, 844)).toEqual({ x: 0, y: 227, width: 390, height: 390 });
  });
  it('moves between the tapped tile and the full screen', () => {
    const tile = { x: 20, y: 400, width: 120, height: 120 };
    expect(lerpRect(tile, screenRect(390, 844), 0)).toEqual(tile);
    expect(lerpRect(tile, screenRect(390, 844), 1)).toEqual({ x: 0, y: 0, width: 390, height: 844 });
    expect(lerpRect(tile, screenRect(390, 844), 0.5)).toEqual({ x: 10, y: 200, width: 255, height: 482 });
  });
  it('refuses an unmeasured element', () => {
    expect(isRect({ x: 0, y: 0, width: 0, height: 10 })).toBe(false);
    expect(isRect(undefined)).toBe(false);
    expect(isRect({ x: 1, y: 2, width: 3, height: 4 })).toBe(true);
  });
});
