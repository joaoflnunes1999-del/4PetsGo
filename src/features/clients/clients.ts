/**
 * « Mes clients » (4PetsGo Pro, founder's decision of 03/12/2026): the Owners a Pet Sitter has worked with, from
 * their wallet lines (missions accepted with them; cancelled ones without a fee are already left out). Pure and
 * tested; amounts are what the Pet Sitter receives.
 */
import type { BookingRequest, Currency } from '@/domain/types';
import type { WalletLine } from '@/features/wallet/wallet';

export type Client = {
  ownerId: string;
  name: string;
  pets: string[];
  missions: number;
  /** Missions finished (money available or paid out). */
  completed: number;
  firstDate: string;
  lastDate: string;
  /** Received or to receive, per currency. */
  earned: { currency: Currency; cents: number }[];
};

export function clientsFrom(lines: WalletLine[], requests: Pick<BookingRequest, 'id' | 'ownerId' | 'ownerName'>[]): Client[] {
  const owners = new Map(requests.map((r) => [r.id, r]));
  const by = new Map<string, Client & { money: Map<Currency, number> }>();
  for (const l of lines) {
    const r = owners.get(l.requestId);
    if (!r?.ownerId) continue;
    const c: Client & { money: Map<Currency, number> } = by.get(r.ownerId) ?? { ownerId: r.ownerId, name: l.ownerName ?? r.ownerName ?? '', pets: [], missions: 0, completed: 0, firstDate: l.startDate, lastDate: l.startDate, earned: [], money: new Map() };
    // A tip adds to what was received, not to the number of missions.
    if (l.kind === 'mission') c.missions += 1;
    if (l.kind === 'mission' && l.state !== 'held') c.completed += 1;
    if (l.startDate < c.firstDate) c.firstDate = l.startDate;
    if (l.startDate > c.lastDate) c.lastDate = l.startDate;
    l.petNames
      .split(' & ')
      .filter(Boolean)
      .forEach((p) => !c.pets.includes(p) && c.pets.push(p));
    c.money.set(l.currency, (c.money.get(l.currency) ?? 0) + l.amountCents);
    if (!c.name && l.ownerName) c.name = l.ownerName;
    by.set(r.ownerId, c);
  }
  return [...by.values()]
    .map(({ money, ...c }) => ({ ...c, earned: [...money].map(([currency, cents]) => ({ currency, cents })) }))
    .sort((a, b) => b.lastDate.localeCompare(a.lastDate));
}

/** A client can be invited to book again once a mission with them is finished. */
export const canInvite = (c: Client) => c.completed > 0;
