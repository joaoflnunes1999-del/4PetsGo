import type { BookingRequest } from '@/domain/types';

import { walletLines, walletTotals } from '../wallet';

const locked = (id: string, price: number, extra: Partial<BookingRequest> = {}): BookingRequest => ({
  id,
  ownerId: 'o',
  petIds: [],
  service: 'boarding',
  startDate: '2026-12-10',
  days: 3,
  country: 'FR',
  currency: 'EUR',
  createdAt: '2026-12-01T10:00:00Z',
  status: 'locked',
  lockedSitterId: 's',
  lockedOfferId: `${id}-o`,
  threads: [{ sitterId: 's', status: 'agreed', offers: [{ id: `${id}-o`, by: 'owner', priceCents: price, createdAt: '', expiresAt: '', status: 'accepted' }] }],
  petSummaries: [{ id: 'p', name: 'Teddy', species: 'dog', breedId: 'x' }],
  ...extra,
});

describe('Pet Sitter wallet', () => {
  it('shows an accepted mission as held, commission already taken off', () => {
    const lines = walletLines({ requests: [locked('A', 12000)], sitterId: 's', commissionRate: 0.05 });
    expect(lines).toMatchObject([{ requestId: 'A', state: 'held', amountCents: 11400, currency: 'EUR', petNames: 'Teddy' }]);
  });

  it('waits for the payment while the mission is only confirmed (accepted, not paid)', () => {
    const r = locked('A', 12000);
    expect(walletLines({ requests: [r], sitterId: 's', commissionRate: 0.05 })[0].awaitingPayment).toBe(true);
    expect(walletLines({ requests: [r], sitterId: 's', commissionRate: 0.05, server: { A: { missionStatus: 'pending_payment' } } })[0].awaitingPayment).toBe(true);
    expect(walletLines({ requests: [r], sitterId: 's', commissionRate: 0.05, server: { A: { missionStatus: 'confirmed' } } })[0].awaitingPayment).toBe(false);
    expect(walletLines({ requests: [r], sitterId: 's', commissionRate: 0.05, localStatus: { A: 'confirmed' } })[0].awaitingPayment).toBe(false);
  });

  it('keeps a cancellation fee of a cancelled request', () => {
    const r = locked('A', 12000, { status: 'cancelled' });
    const server = { A: { missionStatus: 'cancelled' as const, entry: { amountCents: 2850, currency: 'EUR' as const, status: 'available' as const } } };
    expect(walletLines({ requests: [r], sitterId: 's', commissionRate: 0.05, server })).toMatchObject([{ state: 'available', amountCents: 2850 }]);
    expect(walletLines({ requests: [r], sitterId: 's', commissionRate: 0.05 })).toEqual([]);
  });

  it('ignores requests not locked on this sitter', () => {
    const open = locked('B', 5000, { status: 'open', lockedSitterId: undefined });
    const other = locked('C', 5000, { lockedSitterId: 'x' });
    expect(walletLines({ requests: [open, other], sitterId: 's', commissionRate: 0.05 })).toEqual([]);
  });

  it('becomes available once the mission is completed (server, or demo chat)', () => {
    const r = locked('A', 12000);
    expect(walletLines({ requests: [r], sitterId: 's', commissionRate: 0.05, server: { A: { missionStatus: 'completed' } } })[0].state).toBe('available');
    expect(walletLines({ requests: [r], sitterId: 's', commissionRate: 0.05, localStatus: { A: 'completed' } })[0].state).toBe('available');
  });

  it('takes the server entry as the truth (pro rata, paid out) and drops cancellations', () => {
    const lines = walletLines({
      requests: [locked('A', 12000), locked('B', 8000, { startDate: '2026-12-20' }), locked('C', 9000)],
      sitterId: 's',
      commissionRate: 0.05,
      server: {
        A: { missionStatus: 'completed', entry: { amountCents: 3800, currency: 'EUR', status: 'paid_out' } },
        B: { missionStatus: 'cancelled' },
        C: { missionStatus: 'cancelled', entry: { amountCents: 2000, currency: 'EUR', status: 'cancelled' } },
      },
    });
    expect(lines.map((l) => [l.requestId, l.state, l.amountCents])).toEqual([['A', 'paid_out', 3800]]);
  });

  it('adds balances up per currency', () => {
    const lines = walletLines({
      requests: [locked('A', 12000), locked('B', 10000), locked('C', 5000, { currency: 'CHF', country: 'CH' })],
      sitterId: 's',
      commissionRate: 0.05,
      server: { B: { missionStatus: 'completed', entry: { amountCents: 9500, currency: 'EUR', status: 'available' } } },
    });
    expect(walletTotals(lines)).toEqual([
      { currency: 'EUR', heldCents: 11400, availableCents: 9500, paidOutCents: 0 },
      { currency: 'CHF', heldCents: 4750, availableCents: 0, paidOutCents: 0 },
    ]);
  });

  it('shows a paid tip as its own line, never added to the mission', () => {
    const server = { A: { missionStatus: 'completed' as const, entry: { amountCents: 11400, currency: 'EUR' as const, status: 'available' as const }, tip: { netCents: 925, currency: 'EUR' as const, status: 'paid' as const } } };
    const lines = walletLines({ requests: [locked('A', 12000)], sitterId: 's', commissionRate: 0.05, server });
    expect(lines.map((l) => [l.kind, l.amountCents, l.state])).toEqual([['tip', 925, 'available'], ['mission', 11400, 'available']]);
    const sent = walletLines({ requests: [locked('A', 12000)], sitterId: 's', commissionRate: 0.05, server: { A: { ...server.A, tip: { ...server.A.tip, status: 'transferred' as const } } } });
    expect(sent[0].state).toBe('paid_out');
    const disputed = walletLines({ requests: [locked('A', 12000)], sitterId: 's', commissionRate: 0.05, server: { A: { ...server.A, tip: { ...server.A.tip, status: 'reversed' as const } } } });
    expect(disputed.map((l) => l.kind)).toEqual(['mission']);
  });
});
