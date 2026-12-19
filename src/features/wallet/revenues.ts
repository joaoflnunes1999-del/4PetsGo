/**
 * « Mes revenus » (4PetsGo Pro, founder's decision of 03/12/2026): earnings by year and month from the wallet
 * lines, what is still to come, and a CSV export for the accountant. Pure and tested; amounts are what the Pet
 * Sitter receives (commission already taken off), dated by the first day of the mission.
 */
import type { Currency } from '@/domain/types';
import { SERVICE_LABELS } from '@/features/pricing/pricing';

import type { WalletLine } from './wallet';

export const yearsOf = (lines: WalletLine[]): number[] => [...new Set(lines.map((l) => Number(l.startDate.slice(0, 4))))].sort((a, b) => b - a);

export type YearTotals = { currency: Currency; earnedCents: number; upcomingCents: number; missions: number };

/** Per currency: received or available (finished missions), still held (to come), number of missions. */
export function yearTotals(lines: WalletLine[], year: number): YearTotals[] {
  const by = new Map<Currency, YearTotals>();
  for (const l of lines.filter((x) => x.startDate.startsWith(String(year)))) {
    const t = by.get(l.currency) ?? { currency: l.currency, earnedCents: 0, upcomingCents: 0, missions: 0 };
    if (l.state === 'held') t.upcomingCents += l.amountCents;
    else t.earnedCents += l.amountCents;
    if (l.kind === 'mission') t.missions += 1;
    by.set(l.currency, t);
  }
  return [...by.values()];
}

/** Twelve months of one year and one currency: earned and still to come. */
export function monthsOf(lines: WalletLine[], year: number, currency: Currency): { month: number; earnedCents: number; upcomingCents: number }[] {
  const out = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, earnedCents: 0, upcomingCents: 0 }));
  for (const l of lines) {
    if (l.currency !== currency || !l.startDate.startsWith(String(year))) continue;
    const m = out[Number(l.startDate.slice(5, 7)) - 1];
    if (l.state === 'held') m.upcomingCents += l.amountCents;
    else m.earnedCents += l.amountCents;
  }
  return out;
}

const STATE = { held: 'Retenu', available: 'Disponible', paid_out: 'Versé' } as const;
const KIND = { mission: 'Mission', tip: 'Pourboire' } as const;
const cell = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const amount = (cents: number) => `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`;

/** CSV for the accountant (French Excel: « ; » and decimal comma), one line per mission (and per tip) of the year. */
export function revenuesCsv(lines: WalletLine[], year: number, t: (s: string) => string = (x) => x): string {
  const head = ['Date de début', 'Identifiant', 'Type', 'Service', 'Propriétaire', 'Animaux', 'Jours', 'Montant reçu', 'Devise', 'Statut'].map(t);
  const rows = lines
    .filter((l) => l.startDate.startsWith(String(year)))
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || (a.kind === b.kind ? 0 : a.kind === 'mission' ? -1 : 1))
    .map((l) => [l.startDate, l.requestId, t(KIND[l.kind]), t(SERVICE_LABELS[l.service]), l.ownerName ? `@${l.ownerName}` : '', l.petNames, String(l.days), amount(l.amountCents), l.currency, t(STATE[l.state])]);
  return [head, ...rows].map((r) => r.map(cell).join(';')).join('\n') + '\n';
}
