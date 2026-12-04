/**
 * How a mission starts and ends (founder's decision of 04/12/2026). Boarding keeps the hand-over codes (drop-off
 * code at the start, pick-up code at the end). Home visits and dog walks have no codes: the Owner and the Pet Sitter
 * may not meet on the first day. The Pet Sitter taps « Commencer la mission » from the first day, then « Terminer la
 * mission »; the Owner confirms « Tout s'est bien passé », and without an answer the mission ends by itself 48 hours
 * later. Same rules on the server (start_mission_now, request_mission_end, confirm_mission_end, auto_end_missions).
 */
import type { ServiceType } from '@/domain/types';
import type { ChatParty, MissionChat } from '@/features/chat/types';

/** Hours after the Pet Sitter's « Terminer » after which the mission ends without the Owner. */
export const AUTO_END_HOURS = 48;

export const usesHandoverCodes = (service: ServiceType) => service === 'boarding';

/** The moment the mission ends by itself once the Pet Sitter asked to end it. */
export function autoEndAt(endRequestedAt: string): Date {
  return new Date(Date.parse(endRequestedAt) + AUTO_END_HOURS * 3_600_000);
}

export type MissionStep =
  /** Pet Sitter, before the first day: « Commencer » not yet possible. */
  | 'sitter-wait-start'
  /** Pet Sitter, from the first day: « Commencer la mission ». */
  | 'sitter-start'
  /** Pet Sitter, during the mission: « Terminer la mission » (a reason before the last day). */
  | 'sitter-end'
  /** Pet Sitter, end asked: waiting for the Owner (or the 48 h). */
  | 'sitter-wait-owner'
  /** Owner, before the start. */
  | 'owner-wait-start'
  /** Owner, during the mission. */
  | 'owner-running'
  /** Owner, end asked by the Pet Sitter: « Tout s'est bien passé ». */
  | 'owner-confirm'
  | 'done';

/** What a party sees on a visit or walk mission without codes. `startDate` is the first day (YYYY-MM-DD). */
export function missionStep(
  chat: Pick<MissionChat, 'status' | 'endRequestedAt'>,
  me: ChatParty,
  startDate: string,
  now: Date = new Date(),
): MissionStep {
  if (chat.status === 'completed') return 'done';
  if (chat.status === 'confirmed') {
    if (me === 'owner') return 'owner-wait-start';
    return localDay(now) >= startDate ? 'sitter-start' : 'sitter-wait-start';
  }
  if (chat.endRequestedAt) return me === 'owner' ? 'owner-confirm' : 'sitter-wait-owner';
  return me === 'owner' ? 'owner-running' : 'sitter-end';
}

/** The day of a date on this device (YYYY-MM-DD). */
export function localDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
