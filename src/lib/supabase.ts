import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { CLIENT_LIMITS, createLimiter, RateLimitError, requestKind } from '@/features/security/rateLimiter';
import { cleanEmail, cleanText, digitsOnly } from '@/features/security/sanitize';

/**
 * Supabase client. Only the PUBLIC values live in the app (project URL + anon/publishable key, protected by RLS);
 * secret keys stay in Edge Functions. Set them in `.env` (not committed):
 *   EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
 *   EXPO_PUBLIC_SUPABASE_ANON_KEY=<publishable key>
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = !!url && !!anonKey;

// Every request to the backend (Auth, Data API, Edge Functions) goes through this fetch: it is throttled per
// kind of request and counted against a daily budget on the device, before the server's own limits (429).
const limiter = createLimiter(CLIENT_LIMITS);
const guardedFetch: typeof fetch = (input, init) => {
  const target = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const method = init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET');
  try {
    limiter.take([requestKind(target, method), 'daily']);
  } catch (e) {
    return Promise.reject(e);
  }
  return fetch(input, init);
};

export const RATE_LIMITED = 'Trop de requêtes. Réessayez dans un instant.';

/** True when the device throttle or the server (HTTP 429 / RATE_LIMITED) refused the request. */
export function isRateLimited(error: unknown): boolean {
  if (error instanceof RateLimitError) return true;
  const e = error as { status?: number; code?: string; message?: string } | null;
  return !!e && (e.status === 429 || e.code === 'RATE_LIMITED' || /RATE_LIMITED|rate limit|Trop de requêtes/i.test(e.message ?? ''));
}

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
      global: { fetch: guardedFetch },
    })
  : null;

export const AUTH_NOT_CONFIGURED =
  'La connexion n’est pas encore configurée sur cette version de développement (projet Supabase manquant).';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isValidEmail = (email: string) => EMAIL_RE.test(email.trim());

/** Sends a 6-digit sign-in code by e-mail (Supabase Auth OTP). */
export async function sendEmailCode(email: string): Promise<string | undefined> {
  if (!supabase) return AUTH_NOT_CONFIGURED;
  const { error } = await supabase.auth.signInWithOtp({ email: cleanEmail(email), options: { shouldCreateUser: true } });
  if (!error) return undefined;
  return isRateLimited(error) ? RATE_LIMITED : 'Impossible d’envoyer le code. Vérifiez l’adresse e-mail et réessayez.';
}

export async function verifyEmailCode(email: string, code: string): Promise<string | undefined> {
  if (!supabase) return AUTH_NOT_CONFIGURED;
  const { error } = await supabase.auth.verifyOtp({ email: cleanEmail(email), token: digitsOnly(code, 6), type: 'email' });
  if (!error) return undefined;
  return isRateLimited(error) ? RATE_LIMITED : 'Code incorrect ou expiré.';
}

/** Sign in with Apple (iOS): the identity token from Apple is exchanged for a Supabase session. */
export async function signInWithAppleToken(identityToken: string): Promise<string | undefined> {
  if (!supabase) return AUTH_NOT_CONFIGURED;
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: identityToken.trim() });
  if (!error) return undefined;
  return isRateLimited(error) ? RATE_LIMITED : 'La connexion avec Apple a échoué.';
}

/** Returns true when the username is free (any case), checked by the server; undefined without a Supabase project. */
export async function isHandleAvailable(handle: string): Promise<boolean | undefined> {
  if (!supabase) return undefined;
  const { data, error } = await supabase.rpc('handle_available', { p_handle: cleanText(handle).replace(/^@/, '') });
  return error ? undefined : Boolean(data);
}

/**
 * Creates the account with e-mail and password (Supabase Auth). The password goes straight to Supabase over
 * HTTPS and is never stored on the device. Without a Supabase project yet, nothing is sent (local demo).
 */
export async function signUpWithPassword(email: string, password: string): Promise<string | undefined> {
  if (!supabase) return undefined;
  // The password is sent exactly as typed (never cleaned, never stored on the device).
  const { error } = await supabase.auth.signUp({ email: cleanEmail(email), password });
  if (!error) return undefined;
  if (isRateLimited(error)) return RATE_LIMITED;
  return /already/i.test(error.message) ? 'Un compte existe déjà avec cette adresse e-mail.' : 'La création du compte a échoué. Réessayez.';
}
