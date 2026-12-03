import { createRequest, respond } from '@/features/booking/negotiation';

import { cleanExtras, extraLine, extrasForSitter, extrasTotal, stayCents } from '../extras';

describe('paid extras of « Ma vitrine »', () => {
  it('keeps known extras once, a stay price as one unit', () => {
    expect(cleanExtras([{ key: 'bath', qty: 2 }, { key: 'bath', qty: 3 }, { key: 'medication', qty: 9 }, { key: 'massage', qty: 1 }, { key: 'vetTransport', qty: 0 }])).toEqual([
      { key: 'bath', qty: 2 },
      { key: 'medication', qty: 1 },
    ]);
  });
  it('totals the extras; each needs at least 1 per unit', () => {
    const extras = [{ key: 'bath' as const, qty: 2 }, { key: 'medication' as const, qty: 1 }];
    expect(extrasTotal(extras, { bath: 300, medication: 500 })).toBe(1100);
    expect(extrasTotal(extras, { bath: 99, medication: 500 })).toBeUndefined();
    expect(extrasTotal(extras, { bath: 300 })).toBeUndefined();
    expect(stayCents(16100, extras, { bath: 300, medication: 500 })).toBe(15000);
    expect(extraLine(extras[0])).toBe('Bain × 2');
    expect(extraLine(extras[1])).toBe('Administration de médicaments (séjour)');
  });
  it('a Pet Sitter receives the extras they offer, only while Pro', () => {
    const asked = [{ key: 'bath' as const, qty: 2 }, { key: 'vetTransport' as const, qty: 1 }];
    expect(extrasForSitter(asked, { extras: ['bath'], pro: true })).toEqual([{ key: 'bath', qty: 2 }]);
    expect(extrasForSitter(asked, { extras: ['bath'], pro: false })).toEqual([]);
  });
  it('negotiates two prices: the stay (≥ minimum) and each extra (≥ 1)', () => {
    const now = '2026-12-03T10:00:00Z';
    const extras = [{ key: 'bath' as const, qty: 2 }, { key: 'medication' as const, qty: 1 }];
    const r = createRequest({
      ownerId: 'o', petIds: ['p'], service: 'boarding', startDate: '2026-12-20', days: 3, country: 'FR', floorCents: 6000, now,
      initialPrices: { s1: 15000, s2: 15000 }, extras, extraPrices: { bath: 300, medication: 500 }, extrasBySitter: { s1: extras },
    });
    expect(r.threads[0]).toMatchObject({ extras, offers: [{ priceCents: 16100, extraPrices: { bath: 300, medication: 500 } }] });
    expect(r.threads[1].offers[0].priceCents).toBe(15000);
    expect(() => respond(r, { sitterId: 's1', party: 'sitter', floorCents: 6000, now, action: { type: 'counter', priceCents: 15400, extraPrices: { bath: 300 } } })).toThrow('EXTRA_BELOW_MINIMUM');
    expect(() => respond(r, { sitterId: 's1', party: 'sitter', floorCents: 6000, now, action: { type: 'counter', priceCents: 5000, extraPrices: { bath: 300, medication: 500 } } })).toThrow('BELOW_MINIMUM');
    const c = respond(r, { sitterId: 's1', party: 'sitter', floorCents: 6000, now, action: { type: 'counter', priceCents: 15400, extraPrices: { bath: 350, medication: 600 } } });
    expect(c.threads[0].offers[1]).toMatchObject({ priceCents: 15400 + 700 + 600, extraPrices: { bath: 350, medication: 600 } });
    const locked = respond(c, { sitterId: 's1', party: 'owner', floorCents: 6000, now, action: { type: 'accept' } });
    expect(locked.status).toBe('locked');
  });
});
