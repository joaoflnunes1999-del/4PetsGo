import { chapterProgress, frameScale, twoColumns } from '../layout';

describe('intro layout', () => {
  it('uses two columns only on a wide landscape web window', () => {
    expect(twoColumns(1280, 800, true)).toBe(true);
    expect(twoColumns(1024, 768, true)).toBe(true);
    expect(twoColumns(1000, 700, true)).toBe(false);
    expect(twoColumns(1024, 1366, true)).toBe(false);
    expect(twoColumns(1280, 800, false)).toBe(false);
  });

  it('keeps the frame at its size when there is room, never bigger than asked', () => {
    expect(frameScale({ w: 270, h: 405 }, { width: 390, height: 600 }, 1)).toBe(1);
    expect(frameScale({ w: 270, h: 405 }, { width: 640, height: 800 }, 1.8)).toBe(1.8);
    expect(frameScale({ w: 270, h: 405 }, { width: 640, height: 600 }, 1.8)).toBeCloseTo((600 - 24) / 417, 6);
  });

  it('shrinks the frame on a short screen, down to 0.4', () => {
    expect(frameScale({ w: 270, h: 405 }, { width: 390, height: 300 }, 1)).toBeCloseTo((300 - 24) / 417, 6);
    expect(frameScale({ w: 270, h: 405 }, { width: 390, height: 20 }, 1)).toBe(0.4);
  });

  it('fills the chapter ring with the scroll', () => {
    expect(chapterProgress(0, 390, 9)).toBeCloseTo(1 / 9, 9);
    expect(chapterProgress(390 * 4, 390, 9)).toBeCloseTo(5 / 9, 9);
    expect(chapterProgress(390 * 8, 390, 9)).toBe(1);
    expect(chapterProgress(-200, 390, 9)).toBeCloseTo(1 / 9, 9);
    expect(chapterProgress(5000, 0, 9)).toBeCloseTo(1 / 9, 9);
  });
});
