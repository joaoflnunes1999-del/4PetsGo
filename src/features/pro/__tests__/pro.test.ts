import { commissionRateFor } from '@/features/pricing/sitterShare';

import { featureProSitters, isProActive, PRO_PRICE_CENTS, yearlyPerMonthCents, yearlySavingPercent } from '../pro';

const NOW = Date.parse('2026-12-03T12:00:00Z');
const future = '2027-01-03T12:00:00Z';
const past = '2026-12-01T12:00:00Z';

describe('4PetsGo Pro', () => {
  it('is Pro only while pro_until is in the future', () => {
    expect(isProActive(future, NOW)).toBe(true);
    expect(isProActive(past, NOW)).toBe(false);
    expect(isProActive(undefined, NOW)).toBe(false);
    expect(isProActive('nonsense', NOW)).toBe(false);
  });

  it('prices: 9,90 a month, 79 a year (33 % less, 6,58 a month)', () => {
    expect(PRO_PRICE_CENTS).toEqual({ monthly: 990, yearly: 7900 });
    expect(yearlySavingPercent()).toBe(33);
    expect(yearlyPerMonthCents()).toBe(658);
  });

  it('takes 0 % at any level while Pro (even a Master saves their 1 %), the level rate otherwise', () => {
    expect(commissionRateFor(0, undefined, NOW)).toBe(0.05);
    expect(commissionRateFor(0, future, NOW)).toBe(0);
    expect(commissionRateFor(5000, future, NOW)).toBe(0);
    expect(commissionRateFor(5000, undefined, NOW)).toBe(0.01);
    expect(commissionRateFor(0, past, NOW)).toBe(0.05);
  });

  it('puts at most two Pro Pet Sitters « En avant », the rest keeps its order', () => {
    const r = (id: string, pro = false) => ({ sitter: { id, proUntil: pro ? future : undefined } });
    const ranked = [r('a'), r('b', true), r('c'), r('d', true), r('e', true)];
    const { list, featured } = featureProSitters(ranked, '2026-12-03', NOW);
    expect(featured.size).toBe(2);
    expect(list.slice(0, 2).every((x) => featured.has(x.sitter.id))).toBe(true);
    expect(list.slice(2).map((x) => x.sitter.id)).toEqual(ranked.map((x) => x.sitter.id).filter((id) => !featured.has(id)));
    expect(list).toHaveLength(5);
    // Same day, same order; nobody featured without Pro.
    expect(featureProSitters(ranked, '2026-12-03', NOW).list).toEqual(list);
    expect(featureProSitters([r('a'), r('c')], '2026-12-03', NOW).featured.size).toBe(0);
  });

  it('rotates the featured places from one day to the next', () => {
    const ranked = Array.from({ length: 8 }, (_, i) => ({ sitter: { id: `s${i}`, proUntil: future } }));
    const firsts = new Set(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'].map((d) => featureProSitters(ranked, d, NOW).list[0].sitter.id));
    expect(firsts.size).toBeGreaterThan(1);
  });
});
