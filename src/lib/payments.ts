/**
 * Stripe from the app (founder's decision of 02/12/2026): the app never holds a Stripe key. It asks the Edge
 * Functions for a Stripe-hosted page (Checkout for the Owner's payment, onboarding for the Pet Sitter's payouts)
 * and opens it: same tab on the web, in-app browser on the iPhone. The server and the webhook do the rest.
 */
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { currentLanguage } from '@/i18n';
import { serverErrorMessage } from '@/features/sync/requestRows';
import type { TipSettingsByCurrency } from '@/features/tips/tips';

import { supabase } from './supabase';

export type StripeAccountStatus = {
  connected: boolean;
  transfersEnabled: boolean;
  payoutsEnabled: boolean;
  requirementsDue: number;
};

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const UNAVAILABLE = 'Le paiement est momentanément indisponible. Réessayez dans un instant.';

async function invoke<T>(name: string, body: Record<string, unknown>): Promise<Result<T>> {
  if (!supabase) return { ok: false, error: UNAVAILABLE };
  try {
    const { data, error } = await supabase.functions.invoke(name, { body });
    if (error) {
      // The function's JSON error ({ code }) is in the response.
      const ctx = (error as { context?: Response }).context;
      const payload = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => undefined) : undefined;
      const code = (payload as { code?: string } | undefined)?.code;
      return { ok: false, error: code ? serverErrorMessage({ message: code }) : UNAVAILABLE };
    }
    return { ok: true, value: data as T };
  } catch {
    return { ok: false, error: UNAVAILABLE };
  }
}

/** Where Stripe sends the member back: this page on the web, the app's link on the iPhone. */
export function returnUrlFor(path: string): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `${window.location.origin}/${path}`;
  return Linking.createURL(path);
}

/** Opens a Stripe page. Web: leaves for Stripe (returns 'redirecting'). iPhone: in-app browser, back to the app. */
async function openStripe(url: string, returnUrl: string): Promise<'redirecting' | 'returned' | 'cancelled'> {
  if (Platform.OS === 'web') {
    window.location.assign(url);
    return 'redirecting';
  }
  const result = await WebBrowser.openAuthSessionAsync(url, returnUrl);
  return result.type === 'success' ? 'returned' : 'cancelled';
}

/** Is Stripe switched on for this project (then a mission is confirmed by paying)? */
export async function paymentsEnabled(): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.rpc('payments_enabled');
  return !error && data === true;
}

/** Owner: pays the locked mission (price + 4PetsGo fee) on Stripe Checkout. */
export async function payMission(missionId: string, requestId: string): Promise<Result<'redirecting' | 'returned' | 'cancelled'>> {
  const back = returnUrlFor(`request/${requestId}`);
  const res = await invoke<{ url: string }>('stripe-checkout', { missionId, returnUrl: back, locale: currentLanguage() });
  if (!res.ok) return res;
  return { ok: true, value: await openStripe(res.value.url, back) };
}

/** Owner: a tip for the Pet Sitter of a finished mission (19/12/2026), a separate Stripe Checkout. */
export async function payTip(missionId: string, requestId: string, amountCents: number): Promise<Result<'redirecting' | 'returned' | 'cancelled'>> {
  const back = returnUrlFor(`mission/${requestId}`);
  const res = await invoke<{ url: string }>('stripe-tip', { missionId, amountCents, returnUrl: back, locale: currentLanguage() });
  if (!res.ok) return res;
  return { ok: true, value: await openStripe(res.value.url, back) };
}

/** Tip limits and fees of the server, per currency (pricing_config). */
export async function tipSettings(): Promise<TipSettingsByCurrency> {
  if (!supabase) return {};
  const { data, error } = await supabase.rpc('tip_settings');
  if (error) return {};
  const out: TipSettingsByCurrency = {};
  for (const r of (data ?? []) as { currency: 'EUR' | 'CHF'; fee_rate: number | string; fee_fixed_cents: number; min_cents: number; max_cents: number }[]) {
    out[r.currency] = { feeRate: Number(r.fee_rate), feeFixedCents: r.fee_fixed_cents, minCents: r.min_cents, maxCents: r.max_cents };
  }
  return out;
}

/** Pet Sitter: state of their Stripe account (refreshed from Stripe). */
export async function stripeAccountStatus(): Promise<Result<StripeAccountStatus>> {
  const res = await invoke<{ connected: boolean; transfers_enabled?: boolean; payouts_enabled?: boolean; requirements_due?: number }>(
    'stripe-connect',
    { action: 'refresh' },
  );
  if (!res.ok) return res;
  const v = res.value;
  return {
    ok: true,
    value: {
      connected: v.connected,
      transfersEnabled: !!v.transfers_enabled,
      payoutsEnabled: !!v.payouts_enabled,
      requirementsDue: v.requirements_due ?? 0,
    },
  };
}

/** Pet Sitter: Stripe's onboarding (identity, bank account), or their Express dashboard once it is set up. */
export async function openStripeAccount(action: 'onboard' | 'dashboard'): Promise<Result<'redirecting' | 'returned' | 'cancelled'>> {
  const back = returnUrlFor('missions');
  const res = await invoke<{ url: string }>('stripe-connect', { action, returnUrl: back });
  if (!res.ok) return res;
  return { ok: true, value: await openStripe(res.value.url, back) };
}

/** After the end code or a cancellation: moves the money now (the server's cron would do it within 10 minutes). */
export function settleMissionSoon(missionId: string): void {
  void invoke('stripe-jobs', { missionId });
}

// ---------------------------------------------------------------------------
// 4PetsGo Pro (Pet Sitters, web): Stripe subscription, managed in Stripe's customer portal.
// ---------------------------------------------------------------------------
export type ProState = { pro: boolean; plan?: 'monthly' | 'yearly'; periodEnd?: string; cancelAtPeriodEnd?: boolean };

/** Pet Sitter: subscribes on Stripe Checkout, once they asked for an immediate start (`WithdrawalConsent`); back on `pro?pro=success` (or `cancel`). */
export async function subscribePro(plan: 'monthly' | 'yearly'): Promise<Result<'redirecting' | 'returned' | 'cancelled'>> {
  const back = returnUrlFor('pro');
  const res = await invoke<{ url: string }>('stripe-pro', { action: 'checkout', plan, returnUrl: back, locale: currentLanguage(), withdrawalWaiver: true });
  if (!res.ok) return res;
  return { ok: true, value: await openStripe(res.value.url, back) };
}

/** Pet Sitter: their subscription as Stripe knows it (also writes it on the server). */
export async function refreshPro(): Promise<Result<ProState>> {
  const res = await invoke<{ pro: boolean; state?: { plan: 'monthly' | 'yearly'; periodEnd: string | null; cancelAtPeriodEnd: boolean } }>(
    'stripe-pro',
    { action: 'refresh' },
  );
  if (!res.ok) return res;
  const st = res.value.state;
  return { ok: true, value: { pro: res.value.pro, plan: st?.plan, periodEnd: st?.periodEnd ?? undefined, cancelAtPeriodEnd: st?.cancelAtPeriodEnd } };
}

/** Pet Sitter: Stripe's portal (cancel, card, invoices); `cancel` opens its cancel page straight away (« Résilier votre contrat »). */
export async function openProPortal(flow?: 'cancel'): Promise<Result<'redirecting' | 'returned' | 'cancelled'>> {
  const back = returnUrlFor('pro');
  const res = await invoke<{ url: string }>('stripe-pro', { action: 'portal', returnUrl: back, ...(flow ? { flow } : {}) });
  if (!res.ok) return res;
  return { ok: true, value: await openStripe(res.value.url, back) };
}

// ---------------------------------------------------------------------------
// Owner Club (Owners, web): yearly Stripe subscription, managed in Stripe's customer portal.
// ---------------------------------------------------------------------------
export type ClubState = { club: boolean; periodEnd?: string; cancelAtPeriodEnd?: boolean };

/** Owner: subscribes on Stripe Checkout, once they asked for an immediate start (`WithdrawalConsent`); back on `owner-club?club=success` (or `cancel`). */
export async function subscribeClub(plan: 'monthly' | 'yearly'): Promise<Result<'redirecting' | 'returned' | 'cancelled'>> {
  const back = returnUrlFor('owner-club');
  const res = await invoke<{ url: string }>('stripe-club', { action: 'checkout', plan, returnUrl: back, locale: currentLanguage(), withdrawalWaiver: true });
  if (!res.ok) return res;
  return { ok: true, value: await openStripe(res.value.url, back) };
}

/** Owner: their Club subscription as Stripe knows it (also writes it on the server). */
export async function refreshClub(): Promise<Result<ClubState>> {
  const res = await invoke<{ club: boolean; state?: { periodEnd: string | null; cancelAtPeriodEnd: boolean } }>('stripe-club', { action: 'refresh' });
  if (!res.ok) return res;
  const st = res.value.state;
  return { ok: true, value: { club: res.value.club, periodEnd: st?.periodEnd ?? undefined, cancelAtPeriodEnd: st?.cancelAtPeriodEnd } };
}

/** Owner: Stripe's portal (cancel, card, invoices); `cancel` opens its cancel page straight away (« Résilier votre contrat »). */
export async function openClubPortal(flow?: 'cancel'): Promise<Result<'redirecting' | 'returned' | 'cancelled'>> {
  const back = returnUrlFor('owner-club');
  const res = await invoke<{ url: string }>('stripe-club', { action: 'portal', returnUrl: back, ...(flow ? { flow } : {}) });
  if (!res.ok) return res;
  return { ok: true, value: await openStripe(res.value.url, back) };
}
