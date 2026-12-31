import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { CLIENT_LIMITS, createLimiter, RateLimitError, requestKind } from '@/features/security/rateLimiter';
import { isSessionResponse, withLocalExpiry } from '@/features/account/sessionClock';
import { isAccountGone } from '@/features/account/accountGone';
import { accountKind, profileFromMetadata, type SocialProfile } from '@/features/account/socialProfile';
import { cleanEmail, cleanText } from '@/features/security/sanitize';
import { captcha, isCaptchaError } from '@/features/security/captcha';
import { pendingMetadata, type PendingSignup } from '@/features/account/pendingSignup';
import { currentLanguage } from '@/i18n';
import { googleAuthUrl, idTokenFrom, randomToken, sha256Hex } from '@/features/account/googleIdToken';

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

// A deleted account's session (refused by the server with ACCOUNT_DELETED): whoever listens (store/accountSync)
// forgets the account on this device. Kept here so that every request is watched, whatever the caller.
let accountGoneListener: (() => void) | undefined;
export function onAccountGone(listener: () => void): void {
  accountGoneListener = listener;
}
/** A sign-out asked on this device (Réglages): not mistaken for a session ended elsewhere. */
export let signingOutHere = false;
export function markSigningOut(on: boolean): void {
  signingOutHere = on;
}
const watchAccountGone = (res: Response): Response => {
  if ((res.status === 401 || res.status === 403) && accountGoneListener) {
    void res
      .clone()
      .json()
      .then((body) => {
        if (isAccountGone(res.status, body)) accountGoneListener?.();
      })
      .catch(() => undefined);
  }
  return res;
};

const guardedFetch: typeof fetch = (input, init) => {
  const target = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const method = init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET');
  try {
    limiter.take([requestKind(target, method), 'daily']);
  } catch (e) {
    return Promise.reject(e);
  }
  if (!isSessionResponse(target)) return fetch(input, init).then(watchAccountGone);
  // A new session: its end is set on this device's clock (a computer whose clock is wrong would otherwise
  // renew the session without end, see features/account/sessionClock.ts).
  return fetch(input, init).then(async (res) => {
    if (!res.ok) return res;
    const body = await res.clone().json().catch(() => undefined);
    if (!body) return res;
    return new Response(JSON.stringify(withLocalExpiry(body, Date.now() / 1000)), { status: res.status, statusText: res.statusText, headers: res.headers });
  });
};

export const RATE_LIMITED = 'Trop de requêtes. Réessayez dans un instant.';

/** True when the device throttle or the server (HTTP 429 / RATE_LIMITED) refused the request. */
export function isRateLimited(error: unknown): boolean {
  if (error instanceof RateLimitError) return true;
  const e = error as { status?: number; code?: string; message?: string } | null;
  return !!e && (e.status === 429 || e.code === 'RATE_LIMITED' || /RATE_LIMITED|rate limit|Trop de requêtes/i.test(e.message ?? ''));
}

/**
 * Which version of the app is calling: the web build id (yyyymmddhhmmss), or `dev` / `native`. The database
 * refuses writes from web versions older than `private.app_settings.min_web_build` (public.check_request): a tab
 * left open on an old version can no longer write anything (founder's bug report, 02/12/2026: an old tab sent a
 * deleted account's profile and pets to the new account). Carried by X-Client-Info, a header Supabase always allows.
 */
export const APP_VERSION_TAG = `4petsgo/${process.env.EXPO_PUBLIC_BUILD_ID ?? (Platform.OS === 'web' ? 'dev' : 'native')}`;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      // PKCE: Google sign-in and the e-mail links come back to the app with a one-time code (auth/callback).
      auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, flowType: 'pkce' },
      global: { fetch: guardedFetch, headers: { 'X-Client-Info': `supabase-js; ${APP_VERSION_TAG}` } },
    })
  : null;

export const AUTH_NOT_CONFIGURED =
  'La connexion n’est pas encore configurée sur cette version de développement (projet Supabase manquant).';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isValidEmail = (email: string) => EMAIL_RE.test(email.trim());

/** Where Google sign-in and the e-mail links (confirmation, new password) bring the member back in the app. */
/** Supabase refused the anti-bot check (missing, expired or failed). */
export const CAPTCHA_FAILED = 'La vérification anti-robot n’a pas abouti. Réessayez.';

export function authRedirectUrl(path: 'auth/callback' | 'auth/reset' = 'auth/callback'): string {
  return Linking.createURL(path);
}

/** E-mail + password sign-in. `unconfirmed` when the address has not been confirmed yet (the server refuses). */
export async function signInWithEmailPassword(email: string, password: string): Promise<{ error?: string; unconfirmed?: boolean }> {
  if (!supabase) return { error: AUTH_NOT_CONFIGURED };
  const captchaToken = await captcha.take();
  const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail(email), password, options: { captchaToken } });
  if (!error) return {};
  if (isRateLimited(error)) return { error: RATE_LIMITED };
  if (isCaptchaError(error.message)) return { error: CAPTCHA_FAILED };
  if (error.code === 'email_not_confirmed' || /not confirmed/i.test(error.message)) {
    return { unconfirmed: true, error: 'Confirmez d’abord votre adresse e-mail : ouvrez le lien que nous vous avons envoyé.' };
  }
  return { error: 'E-mail ou mot de passe incorrect.' };
}

/** Sends the confirmation e-mail again (account created but not confirmed). */
export async function resendConfirmation(email: string): Promise<string | undefined> {
  if (!supabase) return AUTH_NOT_CONFIGURED;
  const captchaToken = await captcha.take();
  const { error } = await supabase.auth.resend({ type: 'signup', email: cleanEmail(email), options: { emailRedirectTo: authRedirectUrl(), captchaToken } });
  if (!error) return undefined;
  if (isCaptchaError(error.message)) return CAPTCHA_FAILED;
  return isRateLimited(error) ? RATE_LIMITED : 'Impossible de renvoyer l’e-mail. Réessayez dans un instant.';
}

/** "Mot de passe oublié" : e-mail with a link to choose a new password (never says whether the account exists). */
export async function sendPasswordReset(email: string): Promise<string | undefined> {
  if (!supabase) return AUTH_NOT_CONFIGURED;
  const captchaToken = await captcha.take();
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail(email), { redirectTo: authRedirectUrl('auth/reset'), captchaToken });
  if (error && isRateLimited(error)) return RATE_LIMITED;
  if (error && isCaptchaError(error.message)) return CAPTCHA_FAILED;
  return undefined;
}

/** New password, once the member came back from the reset e-mail (they then have a recovery session). */
export async function updatePassword(password: string): Promise<string | undefined> {
  if (!supabase) return AUTH_NOT_CONFIGURED;
  const { error } = await supabase.auth.updateUser({ password });
  if (!error) return undefined;
  if (isRateLimited(error)) return RATE_LIMITED;
  if (/same|different/i.test(error.message)) return 'Choisissez un mot de passe différent de l’ancien.';
  // Account with two-step verification: the code of the authenticator app comes first (founder's report of
  // 21/12/2026: « Le lien a expiré » was shown although the link was valid).
  if (error.code === 'insufficient_aal') return MFA_CODE_REQUIRED;
  if (/weak|short|character/i.test(error.message)) return 'Ce mot de passe est trop simple : au moins 8 caractères, dont une lettre et un chiffre.';
  if (error.code === 'session_not_found' || error.code === 'session_expired' || error.status === 401) return 'Le lien a expiré. Demandez un nouvel e-mail.';
  return 'Le mot de passe n’a pas pu être enregistré. Réessayez dans un instant.';
}

/** `updatePassword` refused because the account's two-step verification code was not given yet. */
export const MFA_CODE_REQUIRED = 'Saisissez d’abord le code de votre application d’authentification.';

/** Google or Apple account: adds a password, so the member can also sign in with their e-mail. */
export async function setAccountPassword(password: string): Promise<string | undefined> {
  if (!supabase) return AUTH_NOT_CONFIGURED;
  const { error } = await supabase.auth.updateUser({ password });
  if (!error) return undefined;
  if (isRateLimited(error)) return RATE_LIMITED;
  return /weak|short|character/i.test(error.message)
    ? 'Ce mot de passe est trop simple : au moins 8 caractères, dont une lettre et un chiffre.'
    : 'Le mot de passe n’a pas pu être enregistré. Réessayez dans un instant.';
}

/** A signed-in account (Google, Apple) keeps a copy of its sign-up form until the profile is on the server. */
export async function savePendingSignup(pending: PendingSignup): Promise<void> {
  const data = pendingMetadata(pending);
  if (supabase && data) await supabase.auth.updateUser({ data }).catch(() => undefined);
}

/** Turns the one-time code of a callback link into a session. */
export async function exchangeAuthCode(code: string): Promise<string | undefined> {
  if (!supabase) return AUTH_NOT_CONFIGURED;
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return error ? 'Lien expiré ou déjà utilisé.' : undefined;
}

const GOOGLE_PENDING_KEY = '4petsgo-google-signin';
const GOOGLE_PENDING_MS = 10 * 60 * 1000;

/**
 * Sign in with Google. On the web (founder's choice B of 12/12/2026) the page asks Google itself for an ID token
 * and comes back to our own /auth/callback, so Google shows « 4petsgo.com » and not the Supabase server; the token
 * then opens the session (`finishGoogleSignIn`). On a phone an in-app browser opens Supabase OAuth and the code is
 * exchanged here. Returns an error message, 'redirecting', 'cancelled', or undefined.
 */
export async function signInWithGoogle(): Promise<string | undefined> {
  if (!supabase) return AUTH_NOT_CONFIGURED;
  const redirectTo = authRedirectUrl();
  if (Platform.OS === 'web') {
    const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId || typeof window === 'undefined') return GOOGLE_UNAVAILABLE;
    const nonce = randomToken();
    const state = randomToken();
    // localStorage, not sessionStorage: on an iPhone, Google can come back in another tab (account chooser, Google
    // app), where sessionStorage is empty and the sign-in was lost (founder's report of 17/12/2026).
    window.localStorage.setItem(GOOGLE_PENDING_KEY, JSON.stringify({ nonce, state, at: Date.now() }));
    const lang = currentLanguage();
    window.location.assign(
      googleAuthUrl({ clientId, redirectUri: `${window.location.origin}/auth/callback`, nonceHash: await sha256Hex(nonce), state, lang: lang === 'pt' ? 'pt-PT' : lang }),
    );
    return 'redirecting';
  }
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
  if (error || !data?.url) return GOOGLE_UNAVAILABLE;
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return result.type === 'cancel' || result.type === 'dismiss' ? 'cancelled' : GOOGLE_UNAVAILABLE;
  const code = authCodeFrom(result.url);
  if (!code) return authErrorFrom(result.url) ? GOOGLE_UNAVAILABLE : 'cancelled';
  return exchangeAuthCode(code);
}

/** Web: the ID token Google sent back to /auth/callback opens the Supabase session (undefined when there is none). */
export async function finishGoogleSignIn(url: string): Promise<string | undefined> {
  const got = idTokenFrom(url);
  if (!got) return undefined;
  if (!supabase) return AUTH_NOT_CONFIGURED;
  const raw = typeof window !== 'undefined' ? window.localStorage.getItem(GOOGLE_PENDING_KEY) : null;
  if (typeof window !== 'undefined') window.localStorage.removeItem(GOOGLE_PENDING_KEY);
  const pending = raw ? (JSON.parse(raw) as { nonce?: string; state?: string; at?: number }) : undefined;
  // Only a sign-in started in this browser in the last 10 minutes: same state, and the nonce Supabase checks.
  if (!pending?.nonce || pending.state !== got.state || Date.now() - (pending.at ?? 0) > GOOGLE_PENDING_MS) return GOOGLE_UNAVAILABLE;
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: got.idToken, nonce: pending.nonce });
  return error ? GOOGLE_UNAVAILABLE : undefined;
}

export const GOOGLE_UNAVAILABLE = 'La connexion avec Google ne répond pas pour le moment. Continuez avec votre e-mail.';

/** Error sent back in a callback URL (`error_code` / `error_description`, in the query string or the fragment). */
export function authErrorFrom(url: string): { code?: string; description?: string } | undefined {
  const get = (k: string) => {
    const m = url.match(new RegExp(`[?#&]${k}=([^&#]+)`));
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : undefined;
  };
  const code = get('error_code') ?? get('error');
  return code ? { code, description: get('error_description') } : undefined;
}

/** E-mail link in the "token hash" form ({{ .TokenHash }} templates): works on any device or browser. */
export async function verifyEmailLink(tokenHash: string, type: string): Promise<string | undefined> {
  if (!supabase) return AUTH_NOT_CONFIGURED;
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: (type || 'signup') as 'signup' });
  return error ? 'Lien expiré ou déjà utilisé.' : undefined;
}

type Providers = { google: boolean; apple: boolean };
let providers: Promise<Providers> | undefined;
const PROVIDERS_KEY = '4petsgo-auth-providers';
/** The last answer of the project, kept by the browser: the entry screen draws the right buttons from its first frame. */
function storedProviders(): Providers | undefined {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return undefined;
  try {
    const s = JSON.parse(localStorage.getItem(PROVIDERS_KEY) ?? 'null') as Providers | null;
    return s && typeof s.google === 'boolean' && typeof s.apple === 'boolean' ? s : undefined;
  } catch {
    return undefined;
  }
}
let lastProviders: Providers | undefined = isSupabaseConfigured ? storedProviders() : { google: false, apple: false };
let providersConfirmed = !isSupabaseConfigured;
/**
 * Sign-in methods switched on in the Supabase project (public settings). A method that is off is not offered,
 * so nobody lands on a provider's error page.
 */
export function authProviders(): Promise<Providers> {
  if (!isSupabaseConfigured) return Promise.resolve({ google: false, apple: false });
  providers ??= fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey! } })
    .then((r) => r.json())
    .then((s: { external?: Record<string, boolean> }) => {
      const p = { google: !!s.external?.google, apple: !!s.external?.apple };
      lastProviders = p;
      providersConfirmed = true;
      if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(PROVIDERS_KEY, JSON.stringify(p));
        } catch {
          // Storage full or refused: the next visit asks again.
        }
      }
      return p;
    })
    .catch(() => {
      providers = undefined;
      return { google: false, apple: false };
    });
  return providers;
}

/**
 * The sign-in methods, with `known` once the project has answered. Until then, the last answer kept by the browser,
 * or Google on (it is on in the project): the sign-in sheet keeps its height from its first frame instead of growing
 * when the answer arrives (founder's request of 31/12/2026: no jump in the site → sign-in hand-off).
 */
export function useAuthProviders(): Providers & { known: boolean } {
  const [state, setState] = useState(() => ({ ...(lastProviders ?? { google: true, apple: false }), known: providersConfirmed }));
  useEffect(() => {
    let alive = true;
    authProviders().then((p) => alive && setState({ ...p, known: true }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

/** The one-time `code` of a callback URL (query string or fragment), if any. */
export function authCodeFrom(url: string): string | undefined {
  const m = url.match(/[?#&]code=([^&#]+)/);
  return m ? decodeURIComponent(m[1]) : undefined;
}

export async function hasSession(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return !!data.session;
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

export const EMAIL_TAKEN = 'Un compte existe déjà avec cette adresse e-mail.';

/** Is this address free for a new account? (undefined: no project, or no answer) */
export async function isEmailAvailable(email: string): Promise<boolean | undefined> {
  if (!supabase) return undefined;
  const { data, error } = await supabase.rpc('email_available', { p_email: cleanEmail(email) });
  return error ? undefined : Boolean(data);
}

/**
 * While the address is typed in a sign-up form (500 ms pause): true once the server says it already has an account
 * (founder's request of 04/12/2026). Nothing is asked for an invalid address or without a project.
 */
export function useEmailTaken(email: string, enabled: boolean): boolean {
  const [taken, setTaken] = useState<{ email: string; taken: boolean }>();
  const clean = cleanEmail(email);
  const check = enabled && isSupabaseConfigured && isValidEmail(clean);
  useEffect(() => {
    if (!check) return;
    let alive = true;
    const t = setTimeout(() => {
      isEmailAvailable(clean).then((free) => {
        if (alive && free !== undefined) setTaken({ email: clean, taken: !free });
      });
    }, 500);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [clean, check]);
  return check && taken?.email === clean && taken.taken;
}

/**
 * Creates the account with e-mail and password (Supabase Auth). The password goes straight to Supabase over
 * HTTPS and is never stored on the device. Without a Supabase project yet, nothing is sent (local demo).
 */
export async function signUpWithPassword(email: string, password: string, pending?: PendingSignup): Promise<string | undefined> {
  if (!supabase) return undefined;
  // The password is sent exactly as typed (never cleaned, never stored on the device).
  // The confirmation e-mail links back to the app; until the address is confirmed the account cannot sign in.
  // Anti-bot check (Cloudflare Turnstile, verified by Supabase Auth): the token of the widget shown on the form.
  const captchaToken = await captcha.take();
  // The form travels with the account: the first sign-in creates the profile from it, on any browser or device.
  // `lang`: the confirmation e-mail (our own, sent by the auth-email function) is written in the member's language.
  const data = { ...(pending ? pendingMetadata(pending) : undefined), lang: currentLanguage() };
  const { data: created, error } = await supabase.auth.signUp({
    email: cleanEmail(email),
    password,
    options: { emailRedirectTo: authRedirectUrl(), captchaToken, data },
  });
  // A known address: Supabase answers as if a new account was made (no identity, and no e-mail is sent).
  if (!error && created.user && (created.user.identities?.length ?? 1) === 0) return EMAIL_TAKEN;
  if (!error) return undefined;
  if (isRateLimited(error)) return RATE_LIMITED;
  if (isCaptchaError(error.message)) return CAPTCHA_FAILED;
  return /already/i.test(error.message) ? EMAIL_TAKEN : 'La création du compte a échoué. Réessayez.';
}

/**
 * The member already signed in (Google or Apple account without a 4PetsGo profile yet): first name, last name,
 * e-mail and photo from that account, so the sign-up forms start filled in. Undefined when nobody is signed in.
 */
export function useSignedInProfile(): SocialProfile | undefined {
  const [profile, setProfile] = useState<SocialProfile>();
  useEffect(() => {
    let alive = true;
    supabase?.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      if (alive && u) setProfile({ ...profileFromMetadata(u.user_metadata, u.email), ...accountKind(u.app_metadata) });
    });
    return () => {
      alive = false;
    };
  }, []);
  return profile;
}
