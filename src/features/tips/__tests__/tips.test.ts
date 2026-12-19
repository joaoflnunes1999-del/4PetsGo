import { feeRule, paidTipFrom, parseTipAmount, tipAmountValid, tipOpen, tipSplit, type TipSettings } from '../tips';

const S: TipSettings = { feeRate: 0.05, feeFixedCents: 25, minCents: 200, maxCents: 10000 };

describe('tips', () => {
  it('splits 5 % + 0,25 like the server', () => {
    expect(tipSplit(200, S)).toEqual({ feeCents: 35, netCents: 165 });
    expect(tipSplit(500, S)).toEqual({ feeCents: 50, netCents: 450 });
    expect(tipSplit(1000, S)).toEqual({ feeCents: 75, netCents: 925 });
    expect(tipSplit(1500, S)).toEqual({ feeCents: 100, netCents: 1400 });
    expect(tipSplit(250, S)).toEqual({ feeCents: 38, netCents: 212 }); // 12,5 rounded half up
  });

  it('reads typed amounts', () => {
    expect(parseTipAmount('2')).toBe(200);
    expect(parseTipAmount('2,5')).toBe(250);
    expect(parseTipAmount(' 12.75 € ')).toBe(1275);
    expect(parseTipAmount('abc')).toBeUndefined();
    expect(parseTipAmount('1,234')).toBeUndefined();
  });

  it('keeps tips between 2 and 100', () => {
    expect(tipAmountValid(199, S)).toBe(false);
    expect(tipAmountValid(200, S)).toBe(true);
    expect(tipAmountValid(10000, S)).toBe(true);
    expect(tipAmountValid(10001, S)).toBe(false);
    expect(tipAmountValid(undefined, S)).toBe(false);
  });

  it('writes the fee rule', () => {
    expect(feeRule(S, (c) => `${(c / 100).toFixed(2).replace('.', ',')} €`)).toBe('5 % + 0,25 €');
  });

  it('is open 14 days after the end, once', () => {
    const end = '2026-12-01T10:00:00Z';
    const t = new Date(end).getTime();
    expect(tipOpen({ endedAt: end, now: t + 13 * 86_400_000 })).toBe(true);
    expect(tipOpen({ endedAt: end, now: t + 15 * 86_400_000 })).toBe(false);
    expect(tipOpen({ now: t })).toBe(false);
    const tip = paidTipFrom({ amount_cents: 1000, net_cents: 925, fee_cents: 75, currency: 'EUR' }, end);
    expect(tip).toEqual({ amountCents: 1000, netCents: 925, feeCents: 75, currency: 'EUR', paidAt: end });
    expect(tipOpen({ endedAt: end, tip, now: t })).toBe(false);
    expect(paidTipFrom({ amount_cents: 1000 }, end)).toBeUndefined();
  });
});
