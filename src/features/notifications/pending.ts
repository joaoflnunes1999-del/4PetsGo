/**
 * What waits for this member's answer (pure, tested): for a Pet Sitter, every open request where the latest offer
 * is the Owner's (a new request, or a counter-offer); for an Owner, every thread where the Pet Sitter answered.
 * It drives the badge of the Demandes / Missions tab and the "Nouvelle demande" notification.
 */
import type { BookingRequest, Role } from '@/domain/types';
import { turnOf } from '@/features/booking/negotiation';

export type PendingItem = { key: string; requestId: string; sitterId: string; fromName?: string; startDate: string; isNew: boolean };

export function pendingFor(requests: BookingRequest[], role: Role | undefined, myId: string | undefined): PendingItem[] {
  if (!role) return [];
  const me = role === 'sitter' ? 'sitter' : 'owner';
  return requests
    .filter((r) => r.status === 'open')
    .flatMap((r) =>
      r.threads
        .filter((t) => (role === 'sitter' ? t.sitterId === myId : true) && turnOf(t) === me)
        .map((t) => ({
          key: `${r.id}:${t.sitterId}:${t.offers.length}`,
          requestId: r.id,
          sitterId: t.sitterId,
          fromName: role === 'sitter' ? r.ownerName : undefined,
          startDate: r.startDate,
          isNew: t.offers.length === 1,
        })),
    );
}

/** Items that appeared since the last look (to notify once each). */
export const newSince = (before: PendingItem[], now: PendingItem[]) => now.filter((n) => !before.some((b) => b.key === n.key));
