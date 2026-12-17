import { slideDirection } from '../slide';

describe('slideDirection (motion rule 3)', () => {
  it('forward enters from the right, back from the left', () => {
    expect(slideDirection({ step: 2, steps: 7, path: '/a' }, { step: 3, steps: 7, path: '/a' })).toBe(1);
    expect(slideDirection({ step: 3, steps: 7, path: '/a' }, { step: 2, steps: 7, path: '/a' })).toBe(-1);
  });
  it('the first screen of a journey keeps its own entrance', () => {
    expect(slideDirection(undefined, { step: 1, steps: 7, path: '/a' })).toBe(0);
    expect(slideDirection({ step: 3, steps: 4, path: '/a' }, { step: 1, steps: 7, path: '/a' })).toBe(0);
    expect(slideDirection({ step: 3, steps: 7, path: '/a' }, { step: 3, steps: 7, path: '/a' })).toBe(0);
    expect(slideDirection({ step: 3, steps: 7, path: '/a' }, { step: 4, steps: 7, path: '/b' })).toBe(0);
  });
});
