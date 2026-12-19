import type { WalletLine } from '@/features/wallet/wallet';

import { canInvite, clientsFrom } from '../clients';

const line = (requestId: string, startDate: string, state: WalletLine['state'], amountCents: number, petNames = 'Teddy'): WalletLine => ({
  requestId,
  kind: 'mission',
  state,
  amountCents,
  currency: 'EUR',
  service: 'boarding',
  startDate,
  days: 2,
  petNames,
  ownerName: requestId.startsWith('j') ? 'Julie41' : 'Marc22',
});

describe('Mes clients', () => {
  const requests = [
    { id: 'j1', ownerId: 'julie', ownerName: 'Julie41' },
    { id: 'j2', ownerId: 'julie', ownerName: 'Julie41' },
    { id: 'm1', ownerId: 'marc', ownerName: 'Marc22' },
  ];
  it('groups the missions by Owner, most recent client first', () => {
    const clients = clientsFrom([line('j1', '2026-10-01', 'paid_out', 5000), line('j2', '2026-12-10', 'held', 7000, 'Teddy & Lune'), line('m1', '2026-11-01', 'available', 3000, 'Rex')], requests);
    expect(clients.map((c) => c.ownerId)).toEqual(['julie', 'marc']);
    expect(clients[0]).toMatchObject({ name: 'Julie41', missions: 2, completed: 1, firstDate: '2026-10-01', lastDate: '2026-12-10', pets: ['Teddy', 'Lune'], earned: [{ currency: 'EUR', cents: 12000 }] });
  });
  it('invites only a client with a finished mission', () => {
    const [only] = clientsFrom([line('m1', '2026-12-20', 'held', 3000)], requests);
    expect(canInvite(only)).toBe(false);
    expect(canInvite({ ...only, completed: 1 })).toBe(true);
  });
  it('ignores lines without a known Owner', () => {
    expect(clientsFrom([line('x', '2026-12-01', 'held', 100)], requests)).toEqual([]);
  });
});
