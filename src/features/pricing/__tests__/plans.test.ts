import { CLUB_PRICE_CENTS } from '@/features/club/club';
import { PRO_PRICE_CENTS } from '@/features/pro/pro';

import { twelveMonthsCents, yearlyPerMonthCents, yearlySavingPercent } from '../plans';

describe('pricing tables', () => {
  it('compares Pro yearly with twelve months', () => {
    expect(twelveMonthsCents(PRO_PRICE_CENTS.monthly)).toBe(11880);
    expect(yearlySavingPercent(PRO_PRICE_CENTS.yearly, PRO_PRICE_CENTS.monthly)).toBe(33);
    expect(yearlyPerMonthCents(PRO_PRICE_CENTS.yearly)).toBe(658);
  });

  it('compares the Owner Club yearly with twelve months', () => {
    expect(twelveMonthsCents(CLUB_PRICE_CENTS.monthly)).toBe(11880);
    expect(yearlySavingPercent(CLUB_PRICE_CENTS.yearly, CLUB_PRICE_CENTS.monthly)).toBe(57);
    expect(yearlyPerMonthCents(CLUB_PRICE_CENTS.yearly)).toBe(416);
  });
});
