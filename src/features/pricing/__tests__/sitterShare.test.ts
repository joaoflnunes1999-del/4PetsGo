import { commissionRateFor, priceForNet, sitterNetCents } from '../sitterShare';

describe('sitter share', () => {
  it('takes the level commission off, rounded like the server', () => {
    expect(commissionRateFor(0)).toBe(0.05);
    expect(sitterNetCents(12000, 0.05)).toBe(11400);
    expect(sitterNetCents(3333, 0.05)).toBe(3333 - 167);
  });

  it('finds the lowest price that pays the wanted share', () => {
    for (const rate of [0.05, 0.04, 0.03, 0.02, 0.01]) {
      for (const net of [1, 99, 1000, 11400, 12345, 99999]) {
        const price = priceForNet(net, rate);
        expect(sitterNetCents(price, rate)).toBeGreaterThanOrEqual(net);
        expect(sitterNetCents(price - 1, rate)).toBeLessThan(net);
      }
    }
    expect(priceForNet(11400, 0.05)).toBe(12000);
    expect(priceForNet(0, 0.05)).toBe(0);
  });
});
