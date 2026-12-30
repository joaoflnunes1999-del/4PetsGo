import { EMPTY_MS, FILL_MS, waveAmplitude, wavePath } from '../heartFill';

describe('heart that fills like a glass of water', () => {
  it('fills in under a second and empties twice as fast', () => {
    expect(FILL_MS).toBeLessThan(1000);
    expect(EMPTY_MS).toBe(FILL_MS / 2);
  });
  it('has no wave when empty or full, and calmer waves near the top', () => {
    expect(waveAmplitude(0)).toBe(0);
    expect(waveAmplitude(1)).toBe(0);
    expect(waveAmplitude(0.9)).toBeLessThan(waveAmplitude(0.2));
  });
  it('covers the whole heart when full: a flat surface above its top', () => {
    const ys = [...wavePath(1, 0.07, 3).matchAll(/L(-?\d+) (-?[\d.]+)/g)].map((m) => Number(m[2])).filter((y) => y < 26);
    expect(Math.max(...ys)).toBeLessThanOrEqual(4.5);
    expect(new Set(ys).size).toBe(1);
  });
  it('is below the tip when empty', () => {
    const ys = [...wavePath(0, 0, 0).matchAll(/L(-?\d+) (-?[\d.]+)/g)].map((m) => Number(m[2])).filter((y) => y < 26);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(20.5);
  });
});
