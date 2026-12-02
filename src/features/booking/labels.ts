import type { BookingRequest, RequestStatus } from '@/domain/types';

/**
 * Stage of a request as the members read it (founder's decision, 02/12/2026): an accepted price makes the mission
 * "confirmée" (still waiting for the Owner's payment); only the confirmed payment makes it "verrouillée".
 */
export type RequestStage = 'open' | 'confirmed' | 'locked' | 'expired' | 'cancelled';

/** `paid`: the mission is paid (its chat exists: the paid webhook, or the demo confirmation, opened it). */
export function requestStage(status: RequestStatus, paid: boolean): RequestStage {
  if (status === 'locked') return paid ? 'locked' : 'confirmed';
  return status;
}

export const STAGE_BADGE: Record<RequestStage, { label: string; tone: 'primary' | 'success' | 'warning' | 'muted' }> = {
  open: { label: 'En cours', tone: 'primary' },
  confirmed: { label: 'Mission confirmée', tone: 'warning' },
  locked: { label: 'Mission verrouillée', tone: 'success' },
  expired: { label: 'Expirée', tone: 'warning' },
  cancelled: { label: 'Annulée', tone: 'muted' },
};

export const stageOf = (r: Pick<BookingRequest, 'status' | 'id'>, chats: Record<string, unknown>) => requestStage(r.status, !!chats[r.id]);
