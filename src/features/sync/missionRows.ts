/**
 * Mission chats from the server (phase 2, block 3): the rows of missions, messages, mission_events,
 * first_night_reports, reviews and mission_reads become the app's MissionChat, the same model the chat screen
 * already draws, for the Owner and the Pet Sitter (pure, tested). Codes never come from rows: the Owner's drop-off
 * code and the Pet Sitter's pick-up code are read through their RPCs and passed in.
 */
import { emergencyText } from '@/features/emergency/emergency';
import { firstNightReward } from '@/features/levels/levels';
import { careReadText } from '@/features/care/careSheet';
import { paidTipFrom, type PaidTip } from '@/features/tips/tips';
import { PICKUP_REASON_LABELS, type ChatMessage, type ChatParty, type LocalReview, type MissionChat, type MorningAnswer, type NightAnswer, type PickupReason, type TrialReport, type WalkDogs, type WalkMood, type WalkUpdate } from '@/features/chat/types';

export type MissionRow = {
  id: string;
  request_id: string;
  owner_id: string;
  sitter_id: string;
  status: 'pending_payment' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  confirmed_at: string | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
  /** Visits and walks: the Pet Sitter asked to end (older servers: absent). */
  finish_requested_at?: string | null;
  finish_reason?: PickupReason | null;
  /** « Nuit d'essai » (older servers: absent). */
  trial_date?: string | null;
  trial_cents?: number | null;
  trial_status?: 'pending' | 'continued' | null;
  /** When the Pet Sitter said they read the care sheet. */
  care_read_at?: string | null;
};
export type MessageRow = {
  id: string;
  mission_id: string;
  sender_id: string | null;
  body: string | null;
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_mime: string | null;
  attachment_size: number | null;
  created_at: string;
};
export type EventRow = { id: number; mission_id: string; kind: string; payload: Record<string, unknown> | null; created_at: string };
export type FirstNightRow = { mission_id: string; night: NightAnswer; morning: MorningAnswer; comment: string | null; photo_path: string | null; created_at: string; liked_at?: string | null };
export type WalkUpdateRow = {
  mission_id: string;
  walk_index: number;
  pee: boolean;
  poo: boolean;
  mood: WalkMood;
  dogs: WalkDogs;
  comment: string | null;
  photo_path: string | null;
  duration_min: number | null;
  reward: number;
  created_at: string;
  liked_at?: string | null;
};
export type TrialReportRow = { mission_id: string; slept: TrialReport['slept']; ate: TrialReport['ate']; mood: TrialReport['mood']; comment: string | null; created_at: string };
export type ReviewRow = { mission_id: string; author_role: ChatParty; criteria: Record<string, number>; rating: number | string; comment: string | null; created_at: string };
export type ReadRow = { mission_id: string; member_id: string; read_at: string };

export type MissionRowsInput = {
  mission: MissionRow;
  messages: MessageRow[];
  events: EventRow[];
  firstNight?: FirstNightRow;
  reviews: ReviewRow[];
  reads: ReadRow[];
  /** Signed URLs of the files of mission-files (attachments, First Night photo), by path. */
  fileUrls: Record<string, string>;
  petName: string;
  /** Home visit or dog walk: no hand-over codes, the system messages say « mission commencée / terminée ». */
  withoutCodes?: boolean;
  /** Dog walk: Walk Updates instead of the First Night Update, and how many walks the mission has. */
  walk?: { total: number; updates: WalkUpdateRow[] };
  trialReport?: TrialReportRow;
  dropoffCode?: string;
  pickupCode?: string;
  /** The Pet Sitter's username (« @Ines41 a lu la fiche de soins »). */
  sitterHandle?: string;
  /** Pet Sitter: the care sheet holds something to see and is not read yet (`my_unread_care_missions`). */
  careToSee?: boolean;
};

const EVENT_TEXT: Record<string, (e: EventRow, petName: string, withoutCodes: boolean, sitterHandle?: string) => string> = {
  confirmed: () => 'Mission verrouillée · le chat est ouvert',
  started: (_e, pet, noCodes) => (noCodes ? 'Le Pet Sitter a commencé la mission' : `${pet} a été remis au Pet Sitter · mission commencée`),
  pickup_code_generated: (e) => `Code de fin de mission généré · ${PICKUP_REASON_LABELS[(e.payload?.reason as PickupReason) ?? 'completed']}`,
  end_requested: (e) => `Le Pet Sitter a terminé la mission · ${PICKUP_REASON_LABELS[(e.payload?.reason as PickupReason) ?? 'completed']}`,
  completed: (_e, _pet, noCodes) => (noCodes ? 'Mission terminée' : 'Animal récupéré · mission terminée'),
  trial_report: () => 'Bilan de la nuit d’essai envoyé',
  trial_continued: () => 'Nuit d’essai confirmée · garde définitive',
  care_read: (_e, _pet, _noCodes, handle) => careReadText(handle),
  auto_ended: () => 'Terminée automatiquement 24 h après la fin indiquée par le Pet Sitter',
};

/** The chat of a mission, or undefined while it is not confirmed yet (or cancelled). */
export function chatFromRows(i: MissionRowsInput): MissionChat | undefined {
  const m = i.mission;
  if (m.status !== 'confirmed' && m.status !== 'in_progress' && m.status !== 'completed') return undefined;
  const party = (sender: string | null): ChatParty | 'system' => (sender === m.owner_id ? 'owner' : sender === m.sitter_id ? 'sitter' : 'system');

  const messages: ChatMessage[] = [];
  for (const r of i.messages) {
    const file = r.attachment_path
      ? { name: r.attachment_name ?? 'fichier', mime: r.attachment_mime ?? 'application/octet-stream', uri: i.fileUrls[r.attachment_path] ?? '', size: r.attachment_size ?? undefined }
      : undefined;
    messages.push({ id: r.id, from: party(r.sender_id), kind: file ? 'file' : 'text', body: r.body ?? undefined, file, createdAt: r.created_at });
  }
  let pickupReason: PickupReason | undefined;
  let reward: number | undefined;
  let tip: PaidTip | undefined;
  for (const e of i.events) {
    if (e.kind === 'tip_paid') {
      tip = paidTipFrom(e.payload, e.created_at);
      if (tip) messages.push({ id: `tip-${e.id}`, from: 'owner', kind: 'tip', createdAt: e.created_at });
      continue;
    }
    if (e.kind === 'pickup_code_generated') pickupReason = (e.payload?.reason as PickupReason) ?? 'completed';
    if (e.kind === 'first_night_update' && typeof e.payload?.reward === 'number') reward = e.payload.reward;
    if (e.kind === 'emergency') {
      const body = emergencyText(e.payload?.action);
      if (body) messages.push({ id: `ev-${e.id}`, from: 'system', kind: 'event', body, createdAt: e.created_at });
      continue;
    }
    const text = EVENT_TEXT[e.kind];
    if (!text) continue;
    messages.push({ id: `ev-${e.id}`, from: 'system', kind: 'event', body: text(e, i.petName, !!i.withoutCodes, i.sitterHandle), createdAt: e.created_at });
    // The First Night Update card only exists once the pet has been handed over (not for a walk: Walk Updates).
    if (e.kind === 'started' && !i.walk) messages.push({ id: `fn-${e.id}`, from: 'system', kind: 'firstNight', createdAt: e.created_at });
  }
  const walkUpdates: WalkUpdate[] = (i.walk?.updates ?? [])
    .slice()
    .sort((a, b) => a.walk_index - b.walk_index)
    .map((w) => ({
      index: w.walk_index,
      pee: w.pee,
      poo: w.poo,
      mood: w.mood,
      dogs: w.dogs,
      comment: w.comment ?? undefined,
      photo: w.photo_path && i.fileUrls[w.photo_path] ? { name: 'photo.jpg', mime: 'image/jpeg', uri: i.fileUrls[w.photo_path] } : undefined,
      durationMin: w.duration_min ?? undefined,
      sentAt: w.created_at,
      rewardPoints: w.reward,
      likedAt: w.liked_at ?? undefined,
    }));
  for (const w of walkUpdates) messages.push({ id: `wu-${w.index}`, from: 'sitter', kind: 'walkUpdate', walkIndex: w.index, createdAt: w.sentAt });
  messages.sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));

  const fn = i.firstNight;
  const reviews: Partial<Record<ChatParty, LocalReview>> = {};
  for (const r of i.reviews) {
    reviews[r.author_role] = { criteria: r.criteria, rating: Number(r.rating), comment: r.comment ?? undefined, createdAt: r.created_at };
  }
  return {
    requestId: m.request_id,
    status: m.status,
    dropoffCode: i.dropoffCode ?? '',
    dropoffAttempts: 0,
    startedAt: m.started_at ?? undefined,
    pickupCode: m.status === 'in_progress' ? i.pickupCode : undefined,
    pickupReason,
    endRequestedAt: m.finish_requested_at ?? undefined,
    endReason: m.finish_reason ?? undefined,
    endedAt: m.ended_at ?? undefined,
    reviews,
    confirmedAt: m.confirmed_at ?? m.created_at,
    messages,
    firstNight: fn
      ? {
          status: 'answered',
          night: fn.night,
          morning: fn.morning,
          comment: fn.comment ?? undefined,
          photo: fn.photo_path && i.fileUrls[fn.photo_path] ? { name: 'photo.jpg', mime: 'image/jpeg', uri: i.fileUrls[fn.photo_path] } : undefined,
          answeredAt: fn.created_at,
          rewardPoints: reward ?? firstNightReward({ answers: 2, comment: fn.comment ?? undefined }),
          likedAt: fn.liked_at ?? undefined,
        }
      : { status: 'pending', rewardPoints: firstNightReward({ answers: 2 }) },
    ...(i.walk ? { walkUpdates, walksTotal: Math.max(1, i.walk.total) } : {}),
    ...(m.trial_date && m.trial_cents !== null && m.trial_cents !== undefined
      ? {
          trial: {
            date: m.trial_date,
            cents: m.trial_cents,
            status: m.trial_status === 'pending' ? ('pending' as const) : ('continued' as const),
            ...(i.trialReport
              ? {
                  report: {
                    slept: i.trialReport.slept,
                    ate: i.trialReport.ate,
                    mood: i.trialReport.mood,
                    comment: i.trialReport.comment ?? undefined,
                    sentAt: i.trialReport.created_at,
                  },
                }
              : {}),
          },
        }
      : {}),
    remote: { missionId: m.id, ownerId: m.owner_id, sitterId: m.sitter_id },
    careToSee: i.careToSee,
    careReadAt: m.care_read_at ?? undefined,
    tip,
    readAt: Object.fromEntries(i.reads.map((r) => [r.member_id === m.owner_id ? 'owner' : 'sitter', r.read_at])),
  };
}
