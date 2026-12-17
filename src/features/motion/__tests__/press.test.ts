import { PRESS_IN, PRESS_OUT, PRESS_SCALE } from '../press';

describe('press (motion rule 1)', () => {
  it('every button shrinks to 0.97', () => {
    expect(PRESS_SCALE).toBe(0.97);
  });
  it('the press springs are snappy in and soft out', () => {
    expect(PRESS_IN.stiffness).toBeGreaterThan(PRESS_OUT.stiffness);
  });
});
