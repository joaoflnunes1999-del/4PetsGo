import type { WalletLine } from '../wallet';
import { monthsOf, revenuesCsv, yearTotals, yearsOf } from '../revenues';

const l = (requestId: string, startDate: string, state: WalletLine['state'], amountCents: number, currency: WalletLine['currency'] = 'EUR'): WalletLine => ({
  requestId,
  kind: 'mission',
  state,
  amountCents,
  currency,
  service: 'boarding',
  startDate,
  days: 3,
  petNames: 'Teddy & Lune',
  ownerName: 'Julie41',
});

const lines = [l('4PG-AAAAAA', '2026-01-15', 'paid_out', 12345), l('4PG-BBBBBB', '2026-01-20', 'available', 1000), l('4PG-CCCCCC', '2026-12-10', 'held', 5000), l('4PG-DDDDDD', '2025-06-01', 'paid_out', 800), l('4PG-EEEEEE', '2026-03-01', 'available', 4000, 'CHF')];

describe('Mes revenus', () => {
  it('lists the years, newest first', () => expect(yearsOf(lines)).toEqual([2026, 2025]));
  it('totals a year per currency: earned and still to come', () => {
    expect(yearTotals(lines, 2026)).toEqual([
      { currency: 'EUR', earnedCents: 13345, upcomingCents: 5000, missions: 3 },
      { currency: 'CHF', earnedCents: 4000, upcomingCents: 0, missions: 1 },
    ]);
  });
  it('splits a year in twelve months', () => {
    const m = monthsOf(lines, 2026, 'EUR');
    expect(m).toHaveLength(12);
    expect(m[0]).toEqual({ month: 1, earnedCents: 13345, upcomingCents: 0 });
    expect(m[11]).toEqual({ month: 12, earnedCents: 0, upcomingCents: 5000 });
    expect(m[2].earnedCents).toBe(0);
  });
  it('exports a CSV for the accountant (semicolons, decimal comma)', () => {
    const csv = revenuesCsv(lines, 2026).split('\n');
    expect(csv[0]).toBe('Date de début;Identifiant;Type;Service;Propriétaire;Animaux;Jours;Montant reçu;Devise;Statut');
    expect(csv[1]).toBe('2026-01-15;4PG-AAAAAA;Mission;Garde chez le Pet Sitter;@Julie41;Teddy & Lune;3;123,45;EUR;Versé');
    expect(csv).toHaveLength(6);
    expect(revenuesCsv([{ ...lines[0], petNames: 'A;B' }], 2026)).toContain('"A;B"');
  });
  it('lists a tip on its own line, not as a mission', () => {
    const tip = { ...lines[0], kind: 'tip' as const, amountCents: 925 };
    expect(revenuesCsv([tip, lines[0]], 2026).split('\n')[2]).toBe('2026-01-15;4PG-AAAAAA;Pourboire;Garde chez le Pet Sitter;@Julie41;Teddy & Lune;3;9,25;EUR;Versé');
    expect(yearTotals([lines[0], tip], 2026)[0]).toMatchObject({ missions: 1, earnedCents: 12345 + 925 });
  });
});
