import type { BookingRequest } from '@/domain/types';
import { newSince, pendingFor } from '../pending';

const offer = (by: 'owner' | 'sitter', id: string) => ({ id, by, priceCents: 5000, createdAt: '2026-12-01T10:00:00Z', expiresAt: '2026-12-03T10:00:00Z', status: 'pending' as const });
const req = (threads: BookingRequest['threads'], status: BookingRequest['status'] = 'open'): BookingRequest => ({
  id: '4PG-AAAAAA', ownerId: 'o1', petIds: [], service: 'boarding', startDate: '2026-12-20', days: 2, country: 'FR', currency: 'EUR', createdAt: '', status, threads, ownerName: 'Julie41',
});

describe('what waits for my answer', () => {
  it('a new request waits for the Pet Sitter it was sent to, not the others', () => {
    const r = req([{ sitterId: 's1', status: 'negotiating', offers: [offer('owner', 'a')] }, { sitterId: 's2', status: 'negotiating', offers: [offer('owner', 'b')] }]);
    expect(pendingFor([r], 'sitter', 's1')).toEqual([{ key: '4PG-AAAAAA:s1:1', requestId: '4PG-AAAAAA', sitterId: 's1', fromName: 'Julie41', startDate: '2026-12-20', isNew: true }]);
    expect(pendingFor([r], 'owner', 'o1')).toEqual([]);
  });

  it('a counter-offer waits for the Owner; closed requests wait for nobody', () => {
    const r = req([{ sitterId: 's1', status: 'negotiating', offers: [{ ...offer('owner', 'a'), status: 'countered' }, offer('sitter', 'b')] }]);
    expect(pendingFor([r], 'owner', 'o1').map((p) => p.isNew)).toEqual([false]);
    expect(pendingFor([r], 'sitter', 's1')).toEqual([]);
    expect(pendingFor([{ ...r, status: 'locked' }], 'owner', 'o1')).toEqual([]);
  });

  it('notifies each new item once', () => {
    const a = pendingFor([req([{ sitterId: 's1', status: 'negotiating', offers: [offer('owner', 'a')] }])], 'sitter', 's1');
    expect(newSince([], a)).toHaveLength(1);
    expect(newSince(a, a)).toHaveLength(0);
  });
});
