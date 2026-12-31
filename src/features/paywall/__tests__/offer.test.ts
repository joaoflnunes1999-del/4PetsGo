import { offerHome, offerPrices } from '../offer';

describe('sign-up offer', () => {
  it('leads each role home when skipped', () => {
    expect(offerHome('owner')).toBe('/pets');
    expect(offerHome('sitter')).toBe('/feed');
  });

  it('shows the real prices and saving', () => {
    for (const role of ['owner', 'sitter'] as const) {
      expect(offerPrices(role)).toEqual({ yearly: 4990, monthly: 990, yearlyPerMonth: 416, savingPercent: 57 });
    }
  });
});
