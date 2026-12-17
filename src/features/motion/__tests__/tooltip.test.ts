import { TOOLTIP_DELAY_MS, tooltipDelay } from '../tooltip';

describe('tooltipDelay (motion rule 7)', () => {
  it('the first tooltip waits', () => {
    expect(tooltipDelay(1000, undefined)).toBe(TOOLTIP_DELAY_MS);
  });
  it('the next one right after shows at once', () => {
    expect(tooltipDelay(1200, 1000)).toBe(0);
  });
  it('after a pause, it waits again', () => {
    expect(tooltipDelay(5000, 1000)).toBe(TOOLTIP_DELAY_MS);
  });
});
