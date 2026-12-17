import { APPEAR_FROM_SCALE } from '../appear';

describe('appear (motion rule 1)', () => {
  it('never grows from nothing: starts between 0.95 and 0.97', () => {
    expect(APPEAR_FROM_SCALE).toBeGreaterThanOrEqual(0.95);
    expect(APPEAR_FROM_SCALE).toBeLessThanOrEqual(0.97);
  });
});
