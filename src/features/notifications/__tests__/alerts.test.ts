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
      { key: 'cancel:R1', requestId: 'R1', by: 'owner', startDate: '2026-12-20', at: '2026-12-02T11:00:00Z', ownerName: 'Julie41', sitterId: 's', kind: 'cancelled' },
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
  it('a closed account: one alert, saying whether the mission was cancelled or had to end', () => {
    const r = [
      base({ id: 'X', cancelledBy: 'sitter', cancelledAt: '2026-12-02T11:00:00Z', closedByAccount: 'sitter', closedAt: '2026-12-02T11:00:00Z' }),
      base({ id: 'Y', status: 'locked', closedByAccount: 'sitter', closedAt: '2026-12-02T10:00:00Z' }),
    ];
    const alerts = cancellationAlerts(r, 'owner', [], now);
    expect(alerts.map((a) => [a.key, a.kind, a.ended])).toEqual([
      ['closed:X', 'closed', false],
      ['closed:Y', 'closed', true],
    ]);
    expect(cancellationAlerts(r, 'sitter', [], now)).toEqual([]);
  });
  it('needs a role', () => {
    expect(cancellationAlerts([base({ cancelledBy: 'owner', cancelledAt: '2026-12-02T11:00:00Z' })], undefined, [], now)).toEqual([]);
  });
});
