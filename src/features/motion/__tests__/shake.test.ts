import { SHAKE_OFFSETS, SHAKE_STEP_MS, shouldShake } from '../shake';

describe('shake (motion rule 2)', () => {
  it('lasts between 300 and 400 ms and ends in place', () => {
    const total = SHAKE_OFFSETS.length * SHAKE_STEP_MS;
    expect(total).toBeGreaterThanOrEqual(300);
    expect(total).toBeLessThanOrEqual(400);
    expect(SHAKE_OFFSETS[SHAKE_OFFSETS.length - 1]).toBe(0);
  });
  it('shakes when an error appears or changes, never when it goes away or stays', () => {
    expect(shouldShake(undefined, 'Trop court')).toBe(true);
    expect(shouldShake('Trop court', 'Il manque un chiffre')).toBe(true);
    expect(shouldShake('Trop court', 'Trop court')).toBe(false);
    expect(shouldShake('Trop court', undefined)).toBe(false);
  });
});
