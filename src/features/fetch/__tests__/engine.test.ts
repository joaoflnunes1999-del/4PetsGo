import { FetchGame } from '../engine';

const W = 390;
const FLOOR = 800;
const DT = 1 / 60;

/** Throws the ball at (x, y) and plays up to 18 s, calling `each` after every frame. */
function play(x: number, y: number, each?: (g: FetchGame, prevX: number) => void) {
  const g = new FetchGame(W, FLOOR);
  g.throwAt(x, y);
  let prev = g.state.dogX;
  let frames = 0;
  for (; frames < 60 * 18; frames++) {
    const busy = g.tick(DT);
    each?.(g, prev);
    prev = g.state.dogX;
    if (!busy) break;
  }
  return { g, frames };
}

const THROWS: [number, number][] = [];
for (let x = 20; x <= 385; x += 30) for (let y = 100; y <= 796; y += 116) THROWS.push([x, y]);

describe('fetch game', () => {
  it('always brings the ball back, sits, and lets the loop stop', () => {
    for (const [x, y] of THROWS) {
      const { g, frames } = play(x, y);
      expect([x, y, g.state.mode, g.state.dog]).toEqual([x, y, 'rest', 'sit']);
      expect(frames).toBeLessThan(60 * 18);
    }
  });

  it('only ever moves the way it faces, and never jumps across the screen', () => {
    for (const [x, y] of THROWS) {
      play(x, y, (g, prev) => {
        const s = g.state, dx = s.dogX - prev, tf = g.turnFrame();
        const facing = !tf ? s.dir : tf === 1 || tf === 12 ? s.from : tf === 2 ? 0 : s.turnKind === 'home' ? 0 : s.dir;
        if (facing) expect(dx * facing).toBeGreaterThan(-0.05);
        expect(Math.abs(dx)).toBeLessThanOrEqual(8);
      });
    }
  });

  it('never puts its paws on the wall with the ball in its mouth', () => {
    for (const [x, y] of THROWS) {
      play(x, y, (g) => {
        if (g.group() === 'wall' && g.held()) expect(g.state.push).toBeLessThanOrEqual(0.4);
      });
    }
  });

  it('walks only when it was sitting at the throw, and never after breaking into a run', () => {
    for (const [x, y] of THROWS) {
      let ran = false;
      play(x, y, (g) => {
        if (g.group() === 'gallop') ran = true;
        if (ran && g.state.dog === 'run') expect(g.group()).not.toBe('walk');
      });
    }
    // Thrown again while it is still running: no walking at all for that throw.
    const g = new FetchGame(W, FLOOR);
    g.throwAt(380, 700);
    for (let i = 0; i < 40; i++) g.tick(DT);
    expect(g.state.calm).toBe(false);
  });

  it('drops the ball 1.5 s after sitting down with it', () => {
    const { g } = play(200, 790);
    expect(g.state.mode).toBe('rest');
    // Sitting again with the ball: count the frames until it lets go.
    const h = new FetchGame(W, FLOOR);
    h.throwAt(200, 790);
    let sitAt = -1, dropAt = -1;
    for (let i = 0; i < 60 * 18; i++) {
      h.tick(DT);
      if (sitAt < 0 && h.state.dog === 'sit' && h.held()) sitAt = i;
      if (sitAt >= 0 && !h.held()) { dropAt = i; break; }
    }
    expect((dropAt - sitAt) * DT).toBeCloseTo(1.5, 1);
  });

  it('throws the first ball wherever the screen is touched, left, right, high or low', () => {
    for (const [x, y] of [[10, 700], [380, 700], [10, 100], [380, 100], [200, 50]] as const) {
      const g = new FetchGame(W, FLOOR);
      const startX = g.state.bx;
      g.throwAt(x, y);
      expect(Math.sign(g.state.vx)).toBe(Math.sign(x - startX));
      expect(g.state.vy).toBeLessThan(0);
    }
  });

  it('keeps playing when the screen changes size mid-throw (Safari toolbars, iPad turned)', () => {
    const g = new FetchGame(W, FLOOR);
    g.throwAt(350, 300);
    for (let i = 0; i < 10; i++) g.tick(DT);
    const vx = g.state.vx;
    g.resize(W, FLOOR + 60);
    expect(g.state.mode).toBe('flying');
    expect(g.state.vx).toBe(vx);
    let frames = 0;
    while (g.tick(DT) && frames < 60 * 18) frames++;
    expect([g.state.mode, g.state.dog]).toEqual(['rest', 'sit']);
    expect(g.state.by).toBeCloseTo(FLOOR + 60 - 4.5);
  });

  it('with reduce motion, puts the ball down and sits beside it at once', () => {
    const g = new FetchGame(W, FLOOR, () => true);
    g.throwAt(250, 300);
    expect(g.state.mode).toBe('rest');
    expect(g.state.dog).toBe('sit');
    expect(g.state.by).toBeCloseTo(FLOOR - 4.5);
    expect(g.state.bx - g.state.dogX).toBe(98);
  });

  it('draws one photo at a time once settled', () => {
    const { g } = play(120, 400);
    const v = g.view();
    const shown = Object.entries(v.poses).filter(([, o]) => o > 0);
    expect(shown).toEqual([['sit0', 1]]);
    expect(v.ball.visible).toBe(true);
  });
});
