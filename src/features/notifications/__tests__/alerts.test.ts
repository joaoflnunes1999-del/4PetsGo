import type { BookingRequest } from '@/domain/types';

import { cancellationAlerts } from '../alerts';

const base = (over: Partial<BookingRequest>): BookingRequest => ({
  id: 'R1', ownerId: 'o', petIds: [], service: 'boarding', startDate: '2026-12-20', days: 2, country: 'FR', currency: 'EUR',
  createdAt: '2026-12-01T10:00:00Z', status: 'cancelled', threads: [], lockedSitterId: 's', ...over,
});
const now = new Date('2026-12-02T12:00:00Z');

describe('cancellationAlerts', () => {
  it('alerts the other party only', () => {
    const r = [base({ cancelledBy: 'owner', cancelledAt: '2026-12-02T11:00:00Z', ownerName: 'Julie41' })];
    expect(cancellationAlerts(r, 'sitter', [], now)).toEqual([
      { key: 'cancel:R1', requestId: 'R1', by: 'owner', startDate: '2026-12-20', at: '2026-12-02T11:00:00Z', ownerName: 'Julie41', sitterId: 's' },
    ]);
    expect(cancellationAlerts(r, 'owner', [], now)).toEqual([]);
  });
  it('skips dismissed, old, open or plain cancelled requests', () => {
    const r = [
      base({ id: 'A', cancelledBy: 'sitter', cancelledAt: '2026-12-02T11:00:00Z' }),
      base({ id: 'B', cancelledBy: 'sitter', cancelledAt: '2026-10-01T11:00:00Z' }),
      base({ id: 'C', status: 'locked', cancelledBy: 'sitter', cancelledAt: '2026-12-02T11:00:00Z' }),
      base({ id: 'D' }),
    ];
    expect(cancellationAlerts(r, 'owner', ['cancel:A'], now)).toEqual([]);
    expect(cancellationAlerts(r, 'owner', [], now).map((a) => a.requestId)).toEqual(['A']);
  });
  it('needs a role', () => {
    expect(cancellationAlerts([base({ cancelledBy: 'owner', cancelledAt: '2026-12-02T11:00:00Z' })], undefined, [], now)).toEqual([]);
  });
});
