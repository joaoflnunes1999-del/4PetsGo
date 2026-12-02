/**
 * Priority alerts (founder's request, 02/12/2026): a mission cancelled by the other party must reach the member
 * even if the app was closed, and stay until they read it. Pure and tested.
 */
import type { BookingRequest, Role } from '@/domain/types';

export type CancelAlert = {
  key: string;
  requestId: string;
  by: 'owner' | 'sitter';
  startDate: string;
  at: string;
  ownerName?: string;
  sitterId?: string;
  /** 'cancelled': the other party cancelled; 'closed': they closed their account (mission cancelled or, if it
   * had started, ended: `ended`). */
  kind: 'cancelled' | 'closed';
  ended?: boolean;
};

/** Alerts older than this are not shown any more (a device that comes back after months). */
export const ALERT_MAX_AGE_DAYS = 14;

export function cancellationAlerts(
  requests: BookingRequest[],
  role: Role | undefined,
  dismissed: readonly string[],
  now: Date = new Date(),
): CancelAlert[] {
  if (!role) return [];
  const me = role === 'sitter' ? 'sitter' : 'owner';
  const oldest = now.getTime() - ALERT_MAX_AGE_DAYS * 86_400_000;
  const recent = (at?: string) => !!at && new Date(at).getTime() >= oldest;
  return requests
    .flatMap((r): CancelAlert[] => {
      const common = { requestId: r.id, startDate: r.startDate, ownerName: r.ownerName, sitterId: r.lockedSitterId };
      if (r.closedByAccount && r.closedByAccount !== me && recent(r.closedAt)) {
        return [{ ...common, key: `closed:${r.id}`, by: r.closedByAccount, at: r.closedAt!, kind: 'closed', ended: r.status !== 'cancelled' }];
      }
      if (!r.closedByAccount && r.status === 'cancelled' && r.cancelledBy && r.cancelledBy !== me && recent(r.cancelledAt)) {
        return [{ ...common, key: `cancel:${r.id}`, by: r.cancelledBy, at: r.cancelledAt!, kind: 'cancelled' }];
      }
      return [];
    })
    .filter((a) => !dismissed.includes(a.key))
    .sort((a, b) => b.at.localeCompare(a.at));
}
