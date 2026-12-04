import { compactAmount, funnelRows, lostShare, missionTotals, platformRevenue } from '../admin';

describe('admin dashboard', () => {
  it('turns the funnel into shares and marks where most people stop', () => {
    const rows = funnelRows([
      { step: 'signed_up', n: 200 },
      { step: 'pet_added', n: 150 },
      { step: 'searched', n: 140 },
      { step: 'request_sent', n: 40 },
      { step: 'paid', n: 30 },
    ]);
    expect(rows[0]).toMatchObject({ label: 'Compte créé', fromStart: 100, fromPrevious: undefined, biggestDrop: false });
    expect(rows[1]).toMatchObject({ fromPrevious: 75, fromStart: 75 });
    expect(rows[3]).toMatchObject({ label: 'Demande envoyée', fromPrevious: 28.6, fromStart: 20, biggestDrop: true });
    expect(rows.filter((r) => r.biggestDrop)).toHaveLength(1);
  });

  it('never divides by zero', () => {
    const rows = funnelRows([{ step: 'signed_up', n: 0 }, { step: 'paid', n: 0 }]);
    expect(rows.map((r) => [r.fromStart, r.fromPrevious, r.biggestDrop])).toEqual([[0, undefined, false], [0, 0, false]]);
  });

  it('adds the services up, and the platform keeps fees + commissions', () => {
    const one = { requests: 3, accepted: 2, awaiting_payment: 1, validated: 1, in_progress: 0, completed: 1, cancelled_owner: 0, cancelled_sitter: 0 };
    expect(missionTotals({ boarding: one, homeVisits: one, dogWalking: { ...one, completed: 5 } }).completed).toBe(7);
    expect(platformRevenue({ paid: 10000, refunded: 0, owner_fees: 500, commissions: 300, to_sitters: 9000, held: 0 })).toBe(800);
  });

  it('shortens amounts for the bars', () => {
    expect([compactAmount(18000, 'EUR'), compactAmount(108000, 'EUR'), compactAmount(9000, 'CHF'), compactAmount(240000, 'CHF')]).toEqual(['180 €', '1,1 k€', 'CHF 90', 'CHF 2.4k']);
  });

  it('counts the share of requests lost (open ones aside)', () => {
    expect(lostShare({ total: 10, open: 2, expired: 3, cancelled: 1, all_declined: 1, never_paid: 1 })).toBe(60);
    expect(lostShare({ total: 0, open: 0, expired: 0, cancelled: 0, all_declined: 0, never_paid: 0 })).toBe(0);
  });
});
