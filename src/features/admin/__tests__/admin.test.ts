import { ADMIN_TABS, churnRate, cityLabel, compactAmount, eventTitle, firstSub, funnelRows, lostShare, missionTotals, platformRevenue, pointLabel, reloadDelay, tipsByCountry, tipsByCurrency, tipsByMonth } from '../admin';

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

describe('admin reorganized', () => {
  it('opens each tab on its first sub-tab (none on Accueil)', () => {
    expect(ADMIN_TABS.map((t) => t.key)).toEqual(['todo', 'home', 'growth', 'activity', 'finances', 'marketing', 'tools']);
    expect(firstSub('home')).toBe('');
    expect(firstSub('finances')).toBe('revenue');
    expect(ADMIN_TABS.find((t) => t.key === 'finances')?.subs.map((x) => x.label)).toEqual(['Revenus', 'Pourboires', 'Paiements', 'Comptabilité']);
  });

  it('labels days, months and years', () => {
    expect(pointLabel('2026-12-19', 'day')).toBe('19/12');
    expect(pointLabel('2026-12', 'month')).toBe('déc.');
    expect(pointLabel('2026', 'year')).toBe('2026');
  });

  it('measures cancellations against the subscriptions alive 30 days ago', () => {
    const t = { paid_live: 18, ended_30d: 2, started_30d: 0 } as Parameters<typeof churnRate>[0];
    expect(churnRate(t)).toBe(10);
    expect(churnRate({ ...t, paid_live: 0, ended_30d: 0 })).toBe(0);
  });

  it('names what happened, an end marked as such', () => {
    expect(eventTitle({ kind: 'club_started', detail: 'yearly' })).toEqual({ title: 'Owner Club', detail: 'Annuel', ended: false });
    expect(eventTitle({ kind: 'pro_ended', detail: 'monthly' })).toEqual({ title: '4PetsGo Plus', detail: 'Mensuel', ended: true });
    expect(eventTitle({ kind: 'pet_removed', detail: 'rodent' })).toEqual({ title: 'Animal retiré', detail: 'Lapin ou rongeur', ended: true });
    expect(cityLabel('lyon')).toBe('Lyon');
    expect(cityLabel('nowhere')).toBe('nowhere');
  });

  it('gives a burst of pulses one reload, never later than 6 s after the first', () => {
    expect(reloadDelay(0, 0)).toBe(1500);
    expect(reloadDelay(0, 5000)).toBe(1000);
    expect(reloadDelay(0, 7000)).toBe(0);
  });

  it('adds the tips up by month, country and currency, disputes aside', () => {
    const line = { request_id: 'x', transferred_at: null, country: 'FR', currency: 'EUR' as const, status: 'paid' as const, amount: 1000, fee: 75, net: 925 };
    const rows = [
      { ...line, paid_at: '2026-11-30' },
      { ...line, paid_at: '2026-12-01', country: 'CH', currency: 'CHF' as const },
      { ...line, paid_at: '2026-12-02', status: 'reversed' as const },
    ];
    expect(tipsByMonth(rows)).toEqual({ '2026-11': { EUR: { tips: 1, amount: 1000, fee: 75, net: 925 } }, '2026-12': { CHF: { tips: 1, amount: 1000, fee: 75, net: 925 } } });
    expect(tipsByCountry(rows).FR.tips).toBe(1);
    expect(tipsByCurrency(rows)).toEqual({ EUR: { tips: 1, amount: 1000, fee: 75, net: 925 }, CHF: { tips: 1, amount: 1000, fee: 75, net: 925 } });
  });
});
