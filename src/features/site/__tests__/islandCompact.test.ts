import { ISLAND_START, nextIslandScroll, type IslandScroll } from '../islandCompact';

const run = (ys: number[], max = 5000, from: IslandScroll = ISLAND_START) => ys.reduce((s, y) => nextIslandScroll(s, y, max), from);

describe('nextIslandScroll', () => {
  it('stays full near the top', () => {
    expect(run([20, 60, 96]).compact).toBe(false);
  });
  it('folds after 28 px down past the top', () => {
    expect(run([96, 110, 120]).compact).toBe(false);
    expect(run([96, 110, 120, 130]).compact).toBe(true);
  });
  it('opens again after 28 px up, counted from the turn', () => {
    const down = run([100, 200, 400]);
    expect(down.compact).toBe(true);
    expect(nextIslandScroll(down, 380, 5000).compact).toBe(true);
    expect(run([380, 372], 5000, down).compact).toBe(false);
  });
  it('ignores a small jitter', () => {
    const down = run([100, 200, 400]);
    expect(run([390, 400, 392, 401], 5000, down).compact).toBe(true);
  });
  it('opens back at the top and ignores the bounce past the end', () => {
    const down = run([100, 200, 400]);
    expect(nextIslandScroll(down, 50, 5000).compact).toBe(false);
    expect(nextIslandScroll(down, 450, 420)).toBe(down);
  });
});
