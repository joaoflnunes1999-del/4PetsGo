/**
 * Mission chat actions (phase 2, block 3; founder's request 02/12/2026: the Pet Sitter needs the chat once the
 * mission is confirmed, to type the hand-over codes). On the server when the chat comes from it (`chat.remote`),
 * for both parties in real time; on this device for demo chats (demo, E2E). Screens call only these functions.
 */
import type { ChatFile, ChatMessage, ChatParty, MorningAnswer, NightAnswer, PickupReason, TrialReport, WalkUpdate } from '@/features/chat/types';
import { cleanText } from '@/features/security/sanitize';
import {
  cancelMissionRemote,
  continueAfterTrialRemote,
  submitTrialReportRemote,
  confirmMissionEndRemote,
  confirmMissionRemote,
  enterDropoffRemote,
  enterPickupRemote,
  generatePickupRemote,
  likeMissionReport,
  markMissionReadRemote,
  missionIdOf,
  requestMissionEndRemote,
  sendMessageRemote,
  startMissionNowRemote,
  submitFirstNightRemote,
  submitWalkUpdateRemote,
  submitReviewRemote,
  uploadMissionFile,
} from '@/lib/remote';
import { payMission, settleMissionSoon } from '@/lib/payments';

import { refreshRequests } from './accountSync';
import { chatNow, useAppStore, type Result } from './useAppStore';

const chatOf = (requestId: string) => useAppStore.getState().chats[requestId];
const uid = () => useAppStore.getState().sync?.uid;

/** Owner, on a locked request: confirms the mission (payment stand-in until phase 3); the chat opens for both. */
export async function confirmMissionAny(requestId: string): Promise<Result> {
  const req = useAppStore.getState().requests.find((r) => r.id === requestId);
  if (!req?.remote) return useAppStore.getState().confirmMission(requestId);
  const missionId = await missionIdOf(requestId);
  if (!missionId) return { ok: false, error: 'La mission n’est pas encore prête. Réessayez dans un instant.' };
  const res = await confirmMissionRemote(missionId);
  await refreshRequests();
  return res.ok || chatOf(requestId) ? { ok: true } : res;
}

/** Owner, with Stripe switched on: pays the locked mission (Stripe Checkout); the paid webhook confirms it. */
export async function payMissionAny(requestId: string): Promise<{ ok: true; returned: boolean } | { ok: false; error: string }> {
  const missionId = await missionIdOf(requestId);
  if (!missionId) return { ok: false, error: 'La mission n’est pas encore prête. Réessayez dans un instant.' };
  const res = await payMission(missionId, requestId);
  if (!res.ok) return res;
  if (res.value !== 'redirecting') await refreshRequests();
  return { ok: true, returned: res.value === 'returned' };
}

/**
 * Owner or Pet Sitter, before the hand-over: cancels the mission (paid or not). The server applies the refund rules
 * (Owner: by notice, the 4PetsGo fee kept; Pet Sitter: everything back) and closes the request. Demo: on this device.
 */
export async function cancelMissionAny(requestId: string, reason = ''): Promise<Result> {
  const req = useAppStore.getState().requests.find((r) => r.id === requestId);
  if (!req?.remote) {
    useAppStore.setState((s) => {
      const { [requestId]: _gone, ...chats } = s.chats;
      return { chats, requests: s.requests.map((r) => (r.id === requestId ? { ...r, status: 'cancelled' as const } : r)) };
    });
    return { ok: true };
  }
  const missionId = await missionIdOf(requestId);
  if (!missionId) return { ok: false, error: 'La mission n’est pas encore prête. Réessayez dans un instant.' };
  const res = await cancelMissionRemote(missionId, cleanText(reason).slice(0, 400));
  if (res.ok) settleMissionSoon(missionId);
  await refreshRequests();
  return res.ok ? { ok: true } : res;
}

/** Pet Sitter: types the Owner's drop-off code at hand-over. */
export async function enterDropoffAny(requestId: string, code: string): Promise<'started' | 'invalid' | 'locked_out' | { error: string }> {
  const chat = chatOf(requestId);
  if (!chat?.remote) return useAppStore.getState().enterDropoffCode(requestId, code);
  const res = await enterDropoffRemote(chat.remote.missionId, code.replace(/\s/g, ''));
  await refreshRequests();
  return res.ok ? res.value : { error: res.error };
}

/** Pet Sitter: generates the pick-up code (a reason before the last day). */
export async function generatePickupAny(requestId: string, reason?: PickupReason): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  const chat = chatOf(requestId);
  if (!chat?.remote) return useAppStore.getState().generatePickupCode(requestId, reason);
  const res = await generatePickupRemote(chat.remote.missionId, reason ?? 'completed');
  await refreshRequests();
  return res.ok ? { ok: true, code: res.value } : res;
}

/** Owner: types the Pet Sitter's pick-up code → mission completed. */
export async function enterPickupAny(requestId: string, code: string): Promise<'completed' | 'invalid' | 'locked_out' | { error: string }> {
  const chat = chatOf(requestId);
  if (!chat?.remote) return useAppStore.getState().enterPickupCode(requestId, code);
  const res = await enterPickupRemote(chat.remote.missionId, code.replace(/\s/g, ''));
  // The Pet Sitter's share (and any refund) leaves 4PetsGo now rather than at the next cron run.
  if (res.ok && res.value === 'completed') settleMissionSoon(chat.remote.missionId);
  await refreshRequests();
  return res.ok ? res.value : { error: res.error };
}

/** Visits and walks (no codes) — Pet Sitter: starts the mission from its first day; their share is held. */
export async function startMissionAny(requestId: string): Promise<Result> {
  const chat = chatOf(requestId);
  if (!chat?.remote) return useAppStore.getState().startMissionNow(requestId);
  const res = await startMissionNowRemote(chat.remote.missionId);
  await refreshRequests();
  return res.ok ? { ok: true } : res;
}

/** Visits and walks — Pet Sitter: ends the mission (a reason before the last day). The Owner confirms, or 24 h pass. */
export async function requestMissionEndAny(requestId: string, reason?: PickupReason): Promise<Result> {
  const chat = chatOf(requestId);
  if (!chat?.remote) return useAppStore.getState().requestMissionEnd(requestId, reason);
  const res = await requestMissionEndRemote(chat.remote.missionId, reason ?? 'completed');
  await refreshRequests();
  return res.ok ? { ok: true } : res;
}

/** Visits and walks — Owner: « Tout s'est bien passé » → the mission is settled (share available, Paw Points). */
export async function confirmMissionEndAny(requestId: string): Promise<Result> {
  const chat = chatOf(requestId);
  if (!chat?.remote) return useAppStore.getState().confirmMissionEnd(requestId);
  const res = await confirmMissionEndRemote(chat.remote.missionId);
  if (res.ok) settleMissionSoon(chat.remote.missionId);
  await refreshRequests();
  return res.ok ? { ok: true } : res;
}

/** Shows my message at once (two grey ticks), until the server's copy replaces it. */
function showPending(requestId: string, msg: ChatMessage) {
  useAppStore.setState((s) => {
    const chat = s.chats[requestId];
    return chat ? { chats: { ...s.chats, [requestId]: { ...chat, messages: [...chat.messages, msg] } } } : s;
  });
}

export async function sendMessageAny(requestId: string, me: ChatParty, body: string): Promise<Result> {
  const chat = chatOf(requestId);
  const text = cleanText(body, { multiline: true, maxLength: 2000 });
  if (!text) return { ok: true };
  if (!chat?.remote) {
    useAppStore.getState().sendChatMessage(requestId, me, text);
    return { ok: true };
  }
  const id = uid();
  if (!id) return { ok: false, error: 'Connectez-vous pour continuer.' };
  showPending(requestId, { id: `pending-${Date.now()}`, from: me, kind: 'text', body: text, createdAt: new Date().toISOString() });
  const res = await sendMessageRemote({ missionId: chat.remote.missionId, uid: id, body: text });
  await refreshRequests();
  return res;
}

export async function sendFileAny(requestId: string, me: ChatParty, file: ChatFile): Promise<Result> {
  const chat = chatOf(requestId);
  if (!chat?.remote) {
    useAppStore.getState().sendChatFile(requestId, me, file);
    return { ok: true };
  }
  const id = uid();
  if (!id) return { ok: false, error: 'Connectez-vous pour continuer.' };
  const name = cleanText(file.name, { maxLength: 200 }) || 'fichier';
  showPending(requestId, { id: `pending-${Date.now()}`, from: me, kind: 'file', file: { ...file, name }, createdAt: new Date().toISOString() });
  const up = await uploadMissionFile(chat.remote.missionId, { ...file, name });
  if (!up.ok) {
    await refreshRequests();
    return up;
  }
  const res = await sendMessageRemote({ missionId: chat.remote.missionId, uid: id, file: { path: up.path, name, mime: file.mime, size: file.size } });
  await refreshRequests();
  return res;
}

export async function answerFirstNightAny(requestId: string, answer: { night: NightAnswer; morning: MorningAnswer; comment?: string }): Promise<Result> {
  const chat = chatOf(requestId);
  if (!chat?.remote) return useAppStore.getState().answerFirstNight(requestId, answer);
  const res = await submitFirstNightRemote({
    missionId: chat.remote.missionId,
    night: answer.night,
    morning: answer.morning,
    comment: cleanText(answer.comment, { multiline: true, maxLength: 600 }) || undefined,
  });
  await refreshRequests();
  return res.ok ? { ok: true } : res;
}

/**
 * Walk Update (05/12/2026): sent by the Pet Sitter during a dog walk. The photo goes to mission-files first; the
 * server checks the walk, credits the Paw Points and the Owner sees it live.
 */
export async function sendWalkUpdateAny(requestId: string, update: Omit<WalkUpdate, 'sentAt' | 'rewardPoints'>): Promise<Result> {
  const chat = chatOf(requestId);
  if (!chat?.remote) return useAppStore.getState().sendWalkUpdate(requestId, update);
  let photoPath: string | undefined;
  if (update.photo) {
    const up = await uploadMissionFile(chat.remote.missionId, update.photo);
    if (!up.ok) return up;
    photoPath = up.path;
  }
  const res = await submitWalkUpdateRemote({
    missionId: chat.remote.missionId,
    index: update.index,
    pee: update.pee,
    poo: update.poo,
    mood: update.mood,
    dogs: update.dogs,
    comment: cleanText(update.comment, { multiline: true, maxLength: 600 }) || undefined,
    photoPath,
    durationMin: update.durationMin,
  });
  await refreshRequests();
  return res.ok ? { ok: true } : res;
}

export async function submitReviewAny(requestId: string, role: ChatParty, criteria: Record<string, number>, comment?: string): Promise<Result> {
  const chat = chatOf(requestId);
  if (!chat?.remote) return useAppStore.getState().submitReview(requestId, role, criteria, comment);
  const res = await submitReviewRemote(chat.remote.missionId, criteria, cleanText(comment, { multiline: true, maxLength: 1000 }) || undefined);
  await refreshRequests();
  return res.ok ? { ok: true } : res;
}

/**
 * The chat is open on my screen: the other party's messages are read (their ticks turn blue). Only sent when a
 * message of theirs is newer than my last reading, so an open chat costs nothing.
 */
let marking = false;
export async function markReadAny(requestId: string, me: ChatParty): Promise<void> {
  const chat = chatOf(requestId);
  if (!chat?.remote || marking) return;
  const theirs = chat.messages.filter((m) => m.from !== me && m.from !== 'system').at(-1);
  const mine = chat.readAt?.[me];
  if (!theirs || (mine && Date.parse(mine) >= Date.parse(theirs.createdAt))) return;
  marking = true;
  try {
    const res = await markMissionReadRemote(chat.remote.missionId);
    if (res.ok) {
      useAppStore.setState((s) => {
        const c = s.chats[requestId];
        return c ? { chats: { ...s.chats, [requestId]: { ...c, readAt: { ...c.readAt, [me]: res.value } } } } : s;
      });
    }
  } finally {
    marking = false;
  }
}

/** « Nuit d'essai » — Pet Sitter: the report of the night (no photo), from the day of the night. */
export async function sendTrialReportAny(requestId: string, report: Omit<TrialReport, 'sentAt'>): Promise<Result> {
  const chat = chatOf(requestId);
  if (!chat?.trial) return { ok: false, error: 'Cette mission n’a pas de nuit d’essai.' };
  const comment = report.comment ? cleanText(report.comment, { multiline: true, maxLength: 600 }) || undefined : undefined;
  if (!chat.remote) {
    const now = chatNow(chat);
    if (now.slice(0, 10) < chat.trial.date) return { ok: false, error: 'Possible après la nuit d’essai.' };
    if (chat.trial.report) return { ok: false, error: 'Le bilan de la nuit d’essai a déjà été envoyé.' };
    const msg: ChatMessage = { id: `tr-${Date.now()}`, from: 'system', kind: 'event', body: 'Bilan de la nuit d’essai envoyé', createdAt: now };
    useAppStore.setState((s) => ({
      chats: { ...s.chats, [requestId]: { ...chat, trial: { ...chat.trial!, report: { ...report, comment, sentAt: now } }, messages: [...chat.messages, msg] } },
    }));
    return { ok: true };
  }
  const res = await submitTrialReportRemote(chat.remote.missionId, { ...report, comment });
  await refreshRequests();
  return res.ok ? { ok: true } : res;
}

/** « Nuit d'essai » — Owner: the night went well, the stay is final (the usual cancellation conditions apply from now on). */
export async function continueAfterTrialAny(requestId: string): Promise<Result> {
  const chat = chatOf(requestId);
  if (!chat?.trial) return { ok: false, error: 'Cette mission n’a pas de nuit d’essai.' };
  if (!chat.remote) {
    const now = chatNow(chat);
    if (now.slice(0, 10) < chat.trial.date) return { ok: false, error: 'Possible après la nuit d’essai.' };
    const msg: ChatMessage = { id: `tc-${Date.now()}`, from: 'system', kind: 'event', body: 'Nuit d’essai confirmée · garde définitive', createdAt: now };
    useAppStore.setState((s) => ({ chats: { ...s.chats, [requestId]: { ...chat, trial: { ...chat.trial!, status: 'continued' }, messages: [...chat.messages, msg] } } }));
    return { ok: true };
  }
  const res = await continueAfterTrialRemote(chat.remote.missionId);
  await refreshRequests();
  return res.ok ? { ok: true } : res;
}

/**
 * The Owner likes a report (B9): +2 Paw Points for the Pet Sitter, decided by the server, once per report. No walk
 * index = the First Night Update. Demo chats: on this device.
 */
export async function likeReportAny(requestId: string, walkIndex?: number): Promise<Result> {
  const chat = chatOf(requestId);
  if (!chat) return { ok: false, error: 'Mission introuvable.' };
  const now = new Date().toISOString();
  if (!chat.remote) {
    useAppStore.setState((s) => {
      const c = s.chats[requestId];
      if (!c) return {};
      const next = walkIndex
        ? { ...c, walkUpdates: c.walkUpdates?.map((w) => (w.index === walkIndex ? { ...w, likedAt: w.likedAt ?? now } : w)) }
        : { ...c, firstNight: { ...c.firstNight, likedAt: c.firstNight.likedAt ?? now } };
      return { chats: { ...s.chats, [requestId]: next } };
    });
    return { ok: true };
  }
  try {
    await likeMissionReport(chat.remote.missionId, walkIndex);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Une erreur est survenue.' };
  }
  await refreshRequests();
  return { ok: true };
}
