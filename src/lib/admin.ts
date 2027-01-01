/**
 * Admin dashboard (founder's request of 04/12/2026): admin status, second factor (TOTP) and the numbers. The
 * server decides everything (private.admins, session aal2); the app only asks and draws.
 */
import type { AdminDashboard, AdminEvent, AdminGrowth, AdminInsights, AdminMarketing, AdminSeries, AdminTips, GrowthUnit, MissionLine, TipLine } from '@/features/admin/admin';
import type { AdminTicket, AdminTodo } from '@/features/admin/todo';
import { serverErrorMessage } from '@/features/sync/requestRows';

import { supabase } from './supabase';

export type AdminStatus = { admin: boolean; mfa: boolean };

/** Is the signed-in account an admin, and is the second factor done? (false outside a real project) */
export async function adminStatus(): Promise<AdminStatus> {
  if (!supabase) return { admin: false, mfa: false };
  try {
    const { data } = await supabase.rpc('my_admin_status', {});
    const d = (data ?? {}) as Partial<AdminStatus>;
    return { admin: !!d.admin, mfa: !!d.mfa };
  } catch {
    return { admin: false, mfa: false };
  }
}

export async function fetchAdminDashboard(days: number | null, country: string | null): Promise<{ ok: true; value: AdminDashboard } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: 'Service indisponible.' };
  const { data, error } = await supabase.rpc('admin_dashboard', { p_days: days, p_country: country });
  if (error) return { ok: false, error: serverErrorMessage(error) };
  return { ok: true, value: data as AdminDashboard };
}

async function adminRpc<T>(name: string, args: Record<string, unknown>): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: 'Service indisponible.' };
  const { data, error } = await supabase.rpc(name, args);
  if (error) return { ok: false, error: serverErrorMessage(error) };
  return { ok: true, value: data as T };
}
export const fetchAdminSeries = (months: number, country: string | null) => adminRpc<AdminSeries>('admin_timeseries', { p_months: months, p_country: country });
export const fetchAdminInsights = (days: number | null, country: string | null) => adminRpc<AdminInsights>('admin_insights', { p_days: days, p_country: country });
export const fetchMissionLines = (from: string, to: string, country: string | null) =>
  adminRpc<MissionLine[]>('admin_missions_export', { p_from: from, p_to: to, p_country: country });
export const fetchAdminGrowth = (unit: GrowthUnit, country: string | null) => adminRpc<AdminGrowth>('admin_growth', { p_unit: unit, p_country: country });
export const fetchAdminRecent = (kinds: string[] | null, limit: number) => adminRpc<AdminEvent[]>('admin_recent', { p_kinds: kinds, p_limit: limit });
export const fetchAdminMarketing = (days: number | null, country: string | null) => adminRpc<AdminMarketing>('admin_marketing', { p_days: days, p_country: country });
export const fetchAdminTips = (days: number | null, country: string | null) => adminRpc<AdminTips>('admin_tips', { p_days: days, p_country: country });
export const fetchTipLines = (from: string, to: string, country: string | null) =>
  adminRpc<TipLine[]>('admin_tips_export', { p_from: from, p_to: to, p_country: country });

/**
 * Live admin numbers without polling: every change that moves a number writes a line in admin_pulses (read by the
 * admin only, Realtime); `onPulse` runs for each one and once the channel is (re)joined, to catch up.
 */
export function watchAdminPulses(onPulse: () => void): () => void {
  if (!supabase) return () => undefined;
  const db = supabase;
  const channel = db
    .channel('admin-pulses')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'admin_pulses' }, onPulse)
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') onPulse();
    });
  return () => {
    void db.removeChannel(channel);
  };
}

/**
 * The dashboard's address (founder's request of 04/12/2026: not « /admin », so that nobody stumbles on it). It only
 * hides the page: the server alone decides who reads the numbers (admin + second factor).
 */
export const ADMIN_ROUTE = '/k7r2-v9q4-m3x8';

/** The verified TOTP factor of this account, if any. */
export async function verifiedTotp(): Promise<string | undefined> {
  if (!supabase) return undefined;
  const { data } = await supabase.auth.mfa.listFactors();
  return data?.totp?.find((f) => f.status === 'verified')?.id;
}

/** Starts the TOTP set-up: a QR code (SVG data URI) and the secret, to add in an authenticator app. */
export async function enrollTotp(): Promise<{ id: string; qr: string; secret: string } | { error: string }> {
  if (!supabase) return { error: 'Service indisponible.' };
  // An unfinished earlier set-up would block a new one: remove it first.
  const { data: list } = await supabase.auth.mfa.listFactors();
  for (const f of list?.all ?? []) if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `4PetsGo admin ${Date.now()}` });
  if (error || !data) return { error: 'La double authentification n’a pas pu être préparée. Réessayez.' };
  return { id: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** Checks a 6-digit code: the session becomes aal2. */
export async function verifyTotp(factorId: string, code: string): Promise<string | undefined> {
  if (!supabase) return 'Service indisponible.';
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.replace(/\D/g, '') });
  return error ? 'Code incorrect ou expiré. Réessayez.' : undefined;
}

/** « Online » for the dashboard: called every few minutes while a page is visible (signed-in members). */
export async function touchActivity(): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.rpc('touch_activity', {});
  } catch {
    // Never blocks anything.
  }
}

// ---- Memberships given by the admin (founder's request, 06/12/2026) -----------------------------------------
export type GiftKind = 'club' | 'pro';
export type AdminMember = {
  id?: string;
  email: string;
  profile: boolean;
  role?: 'owner' | 'sitter';
  handle?: string;
  first_name?: string;
  country?: string;
  language?: string | null;
  kind?: GiftKind;
  until?: string | null;
};
export type AdminGift = { id: string; kind: GiftKind; months: number; starts_at: string; ends_at: string; created_at: string; revoked_at: string | null; handle: string; email: string | null };
export const GIFT_DURATIONS = [1, 3, 6, 9, 12] as const;

export const adminFindMember = (email: string) => adminRpc<AdminMember | null>('admin_find_member', { p_email: email });
export const adminListGifts = () => adminRpc<AdminGift[]>('admin_list_gifts', { p_limit: 30 });
export const adminRevokeGift = (id: string) => adminRpc<null>('admin_revoke_gift', { p_gift: id });

async function giftFunction<T>(body: Record<string, unknown>): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: 'Service indisponible.' };
  const { data, error } = await supabase.functions.invoke('admin-gift', { body });
  if (error) {
    let code = '';
    try {
      code = ((await (error as { context?: Response }).context?.json()) as { code?: string })?.code ?? '';
    } catch {
      code = '';
    }
    return { ok: false, error: serverErrorMessage({ message: code || error.message }) };
  }
  return { ok: true, value: data as T };
}

/** Gives the membership (Club for an Owner, Pro for a Pet Sitter) and sends the congratulations e-mail. */
export const adminGiveMembership = (email: string, months: number) =>
  giftFunction<{ gift: AdminMember & { months: number }; emailed: boolean; lang: string; error?: string }>({ action: 'grant', email, months });

/** Sends a sample of the e-mail to the admin's own address (gives nothing). */
export const adminTestGiftEmail = (kind: GiftKind, months: number, lang: string) =>
  giftFunction<{ sent: boolean; to: string }>({ action: 'test', kind, months, lang });

/** Individuals over the limits of the last 12 months (legal review, block B4). */
export type IndividualWatchRow = {
  sitter_id: string;
  handle: string | null;
  missions: number;
  amounts: Record<string, number>;
  crossed_at: string;
  contacted_at: string | null;
};
export type IndividualWatch = { missions_limit: number; cents_limit: number; rows: IndividualWatchRow[] };
export const fetchIndividualWatch = () => adminRpc<IndividualWatch>('admin_individual_watch', {});
export const adminMarkContacted = (sitterId: string, note?: string) =>
  adminRpc<string>('admin_mark_contacted', { p_sitter_id: sitterId, p_note: note ?? null });

/** Professional documents to review (legal review, block B2). */
export type AdminDocument = {
  id: string;
  sitter_id: string;
  handle: string | null;
  kind: 'insurance' | 'qualification';
  path: string;
  file_name: string;
  mime: string;
  expires_on: string;
  status: 'pending' | 'validated' | 'refused';
  refusal_reason: string | null;
  created_at: string;
  business_verified: boolean;
};
export const fetchAdminDocuments = (status: 'pending' | null = 'pending') => adminRpc<AdminDocument[]>('admin_documents', { p_status: status });
export const adminReviewDocument = (id: string, validate: boolean, reason?: string) =>
  adminRpc<null>('admin_review_document', { p_id: id, p_validate: validate, p_reason: reason ?? null });
/** A link of 10 minutes to the file (the storage policy lets the admin read, with the second factor). */
export async function adminDocumentUrl(path: string): Promise<string | undefined> {
  if (!supabase) return undefined;
  const { data } = await supabase.storage.from('pro-documents').createSignedUrl(path, 600);
  return data?.signedUrl;
}

// ---- « À faire »: alerts, tickets, bugs, tasks (founder's request of 31/12/2026) -----------------------------
export const fetchAdminTodo = () => adminRpc<AdminTodo>('admin_todo', {});
export const adminResolveAlert = (id: number, status: 'done' | 'ignored', note?: string) =>
  adminRpc<null>('admin_resolve_alert', { p_id: id, p_status: status, p_note: note ?? null });
export const fetchAdminTicket = (id: string) => adminRpc<AdminTicket>('admin_ticket', { p_ticket: id });
export const adminCloseTicket = (id: string, note?: string) => adminRpc<null>('admin_close_ticket', { p_ticket: id, p_note: note ?? null });
export const adminNoteTicket = (id: string, note: string) => adminRpc<null>('admin_note_ticket', { p_ticket: id, p_note: note });
export const adminFixError = (fingerprint: string) => adminRpc<null>('admin_fix_error', { p_fingerprint: fingerprint });
export const adminAddTask = (title: string, due: string | null) => adminRpc<number>('admin_add_task', { p_title: title, p_due: due });
export const adminSetTask = (id: number, done: boolean | null, remove = false) => adminRpc<null>('admin_set_task', { p_id: id, p_done: done, p_delete: remove });

/** The support's reply: written by the database, then the member is e-mailed that it waits in the app. */
export async function adminReplyTicket(id: string, body: string): Promise<{ ok: true; emailed: boolean } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: 'Service indisponible.' };
  const { data, error } = await supabase.functions.invoke('support-reply', { body: { ticket: id, body } });
  if (error) {
    let code = '';
    try {
      code = ((await (error as { context?: Response }).context?.json()) as { code?: string })?.code ?? '';
    } catch {
      code = '';
    }
    return { ok: false, error: serverErrorMessage({ message: code || error.message }) };
  }
  return { ok: true, emailed: !!(data as { emailed?: boolean })?.emailed };
}

/** A link of 10 minutes to a ticket's screenshot. */
export async function adminSupportFileUrl(path: string): Promise<string | undefined> {
  if (!supabase) return undefined;
  const { data } = await supabase.storage.from('support-files').createSignedUrl(path, 600);
  return data?.signedUrl;
}
