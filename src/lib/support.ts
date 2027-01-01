/**
 * Support desk (founder's request of 31/12/2026): the member's tickets on the server, or on the device without a
 * project (demo, E2E). The server numbers the tickets, counts the daily limit and writes the facts for the admin.
 */
import { photoBytes } from '@/lib/imageBytes';
import { isTicketLimit, type SupportKind, type TicketSummary, type TicketThread } from '@/features/support/support';
import { serverErrorMessage } from '@/features/sync/requestRows';
import { useSupportDemo } from '@/store/supportDemo';
import { useAppStore } from '@/store/useAppStore';

import { supabase } from './supabase';

export type SendResult = { ok: true; id: string; number: number } | { ok: false; limit: boolean; error: string };

export async function createTicket(input: {
  kind: SupportKind;
  body: string;
  missionId?: string;
  includeChat?: boolean;
  screenshotUri?: string;
  uid?: string;
}): Promise<SendResult> {
  if (!supabase) return useSupportDemo.getState().create(input.kind, input.body, input.missionId ?? null);
  let path: string | null = null;
  if (input.screenshotUri && input.uid) {
    path = `${input.uid}/${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}.jpg`;
    const up = await supabase.storage.from('support-files').upload(path, await photoBytes(input.screenshotUri), { contentType: 'image/jpeg', upsert: false });
    if (up.error) return { ok: false, limit: false, error: 'La capture d’écran n’a pas pu être envoyée. Réessayez ou envoyez sans elle.' };
  }
  const { data, error } = await supabase.rpc('create_support_ticket', {
    p_kind: input.kind,
    p_body: input.body,
    p_mission: input.missionId ?? null,
    p_include_chat: !!input.includeChat,
    p_screenshot: path,
  });
  if (error) {
    if (path) void supabase.storage.from('support-files').remove([path]);
    return { ok: false, limit: isTicketLimit(error), error: serverErrorMessage(error) };
  }
  const d = data as { id: string; number: number };
  return { ok: true, id: d.id, number: d.number };
}

export async function fetchMyTickets(): Promise<TicketSummary[]> {
  if (!supabase) return useSupportDemo.getState().list();
  const { data, error } = await supabase.rpc('my_support_tickets', {});
  if (error) throw new Error(serverErrorMessage(error));
  return (data ?? []) as TicketSummary[];
}

/** One ticket and its conversation; reading it marks the support's replies as read. */
export async function fetchMyTicket(id: string): Promise<TicketThread> {
  if (!supabase) {
    const t = useSupportDemo.getState().thread(id);
    if (!t) throw new Error('Ce signalement n’existe plus.');
    return t;
  }
  const { data, error } = await supabase.rpc('my_support_ticket', { p_ticket: id });
  if (error) throw new Error(serverErrorMessage(error));
  return data as TicketThread;
}

export async function replyTicket(id: string, body: string): Promise<string | undefined> {
  if (!supabase) return useSupportDemo.getState().reply(id, body);
  const { error } = await supabase.rpc('reply_support_ticket', { p_ticket: id, p_body: body });
  return error ? serverErrorMessage(error) : undefined;
}

/** The support's replies, live (Realtime on the member's own messages); also once the channel is (re)joined. */
export function watchSupport(uid: string, onChange: () => void): () => void {
  if (!supabase) return useSupportDemo.subscribe(onChange);
  const db = supabase;
  const channel = db
    .channel(`support-${uid}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages' }, onChange)
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') onChange();
    });
  return () => {
    void db.removeChannel(channel);
  };
}

/** An app error for the admin's « Bugs » (grouped by the server, without personal data). Never throws. */
export async function reportClientError(message: string, screen: string, version: string, platform: string): Promise<void> {
  // Members only (01/01/2027): without an account nothing is sent, the server refuses it anyway.
  if (!supabase || !useAppStore.getState().sync?.uid) return;
  try {
    await supabase.rpc('report_client_error', { p_message: message, p_screen: screen, p_version: version, p_platform: platform });
  } catch {
    // An error about an error is dropped.
  }
}
