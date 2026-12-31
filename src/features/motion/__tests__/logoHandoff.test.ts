import { centrePose, curvePose, mixPose, parseSiteTile, REST, sitePose } from '../logoHandoff';

const slot = { x: 120, y: 200, w: 150, h: 140 };
const shape = { cx: 0.5, cy: 0.3, w: 0.5 };
const fallback = { x: 44, y: 36, size: 40 };

describe('logo hand-off', () => {
  it('reads the site square from the link, else the default', () => {
    expect(parseSiteTile('30,28.5,36', fallback)).toEqual({ x: 30, y: 28.5, size: 36 });
    expect(parseSiteTile(undefined, fallback)).toBe(fallback);
    expect(parseSiteTile('1,2', fallback)).toBe(fallback);
    expect(parseSiteTile('a,2,3', fallback)).toBe(fallback);
    expect(parseSiteTile('1,2,0', fallback)).toBe(fallback);
  });

  it('puts the cream square exactly on the site square', () => {
    const p = sitePose(slot, fallback, shape);
    expect(p.scale).toBeCloseTo(40 / 75);
    // Where the square's centre lands once the view is moved and scaled around its own centre.
    const cx = slot.x + slot.w / 2 + p.x + (shape.cx - 0.5) * slot.w * p.scale;
    const cy = slot.y + slot.h / 2 + p.y + (shape.cy - 0.5) * slot.h * p.scale;
    expect(cx).toBeCloseTo(44);
    expect(cy).toBeCloseTo(36);
  });

  it('centres the logo on the screen, larger', () => {
    const p = centrePose(slot, { w: 400, h: 800 });
    expect(slot.x + slot.w / 2 + p.x).toBe(200);
    expect(slot.y + slot.h / 2 + p.y).toBe(400);
    expect(p.scale).toBeGreaterThan(1);
  });

  it('mixes poses and ends at rest', () => {
    const a = { x: 10, y: -20, scale: 0.5 };
    expect(mixPose(a, REST, 0)).toEqual(a);
    expect(mixPose(a, REST, 1)).toEqual(REST);
    expect(mixPose(a, REST, 0.5)).toEqual({ x: 5, y: -10, scale: 0.75 });
  });
});

describe('curvePose', () => {
  const a = { x: -150, y: -300, scale: 0.4 };
  const mid = { x: 0, y: 200, scale: 1.25 };
  it('starts at the site pose, passes through the centre halfway, ends at rest', () => {
    expect(curvePose(a, mid, REST, 0)).toEqual(a);
    const half = curvePose(a, mid, REST, 0.5);
    expect(half.x).toBeCloseTo(0);
    expect(half.y).toBeCloseTo(200);
    expect(half.scale).toBeCloseTo(1.25);
    expect(curvePose(a, mid, REST, 1)).toEqual(REST);
  });
});
