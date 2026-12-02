/**
 * Priority alerts (founder's request, 02/12/2026): a mission cancelled by the other party must reach the member
 * even if the app was closed, and stay until they read it. Pure and tested.
 */
import type { BookingRequest, Role } from '@/domain/types';

export type CancelAlert = { key: string; requestId: string; by: 'owner' | 'sitter'; startDate: string; at: string; ownerName?: string; sitterId?: string };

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
  return requests
    .filter((r) => r.status === 'cancelled' && r.cancelledBy && r.cancelledBy !== me && r.cancelledAt)
    .filter((r) => new Date(r.cancelledAt!).getTime() >= oldest)
    .map((r) => ({
      key: `cancel:${r.id}`,
      requestId: r.id,
      by: r.cancelledBy!,
      startDate: r.startDate,
      at: r.cancelledAt!,
      ownerName: r.ownerName,
      sitterId: r.lockedSitterId,
    }))
    .filter((a) => !dismissed.includes(a.key))
    .sort((a, b) => b.at.localeCompare(a.at));
}
