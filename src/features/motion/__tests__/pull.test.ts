import { PULL_THRESHOLD, pullProgress, releasePull } from '../pull';

describe('pull to refresh', () => {
  it('refreshes only past the threshold, never twice', () => {
    expect(releasePull(PULL_THRESHOLD, false)).toBe('refresh');
    expect(releasePull(PULL_THRESHOLD - 1, false)).toBe('settle');
    expect(releasePull(PULL_THRESHOLD + 40, true)).toBe('settle');
  });
  it('shows the spinner as the list stretches', () => {
    expect(pullProgress(0)).toBe(0);
    expect(pullProgress(PULL_THRESHOLD / 2)).toBe(0.5);
    expect(pullProgress(PULL_THRESHOLD * 3)).toBe(1);
  });
});
