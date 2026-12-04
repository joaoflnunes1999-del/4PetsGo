/**
 * Admin dashboard (founder's request of 04/12/2026): admin status, second factor (TOTP) and the numbers. The
 * server decides everything (private.admins, session aal2); the app only asks and draws.
 */
import type { AdminDashboard, AdminInsights, AdminSeries, MissionLine } from '@/features/admin/admin';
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
