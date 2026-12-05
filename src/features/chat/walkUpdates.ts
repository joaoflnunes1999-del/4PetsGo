import type { MissionChat } from './types';

/** Longest clock shown for a walk: beyond, the walk started another day and the clock means nothing. */
export const WALK_CLOCK_MAX_MIN = 240;

/**
 * Walk Update (05/12/2026): which walk comes next, out of how many, and since when it runs. Undefined when there is
 * nothing to send: not a walk, not started, the Pet Sitter is ending the mission, or every walk has its update.
 */
export function walkProgress(chat: Pick<MissionChat, 'status' | 'startedAt' | 'endRequestedAt' | 'walkUpdates' | 'walksTotal'>):
  | { next: number; total: number; since: string }
  | undefined {
  if (!chat.walkUpdates || chat.status !== 'in_progress' || chat.endRequestedAt || !chat.startedAt) return undefined;
  const total = Math.max(1, chat.walksTotal ?? 1);
  const sent = new Set(chat.walkUpdates.map((w) => w.index));
  let next = 1;
  while (sent.has(next)) next++;
  if (next > total) return undefined;
  const last = chat.walkUpdates.map((w) => w.sentAt).sort().at(-1);
  return { next, total, since: last ?? chat.startedAt };
}

/** « 12:05 » minutes and seconds of the walk so far, or undefined beyond WALK_CLOCK_MAX_MIN. */
export function walkClock(since: string, now: number): string | undefined {
  const s = Math.max(0, Math.floor((now - Date.parse(since)) / 1000));
  if (s > WALK_CLOCK_MAX_MIN * 60) return undefined;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Minutes of the walk so far, sent with the update (undefined when the clock is not meaningful). */
export function walkMinutes(since: string, now: number): number | undefined {
  const m = Math.floor((now - Date.parse(since)) / 60000);
  return m >= 0 && m <= WALK_CLOCK_MAX_MIN ? m : undefined;
}
