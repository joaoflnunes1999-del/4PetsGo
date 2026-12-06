// Stripe REST calls from the Edge Functions (server only). The secret key never leaves the function's secrets.
// Plain fetch with a pinned API version, no SDK: the calls are few and each one is tested.
import { secret } from './guard.ts';

export const STRIPE_VERSION = '2026-11-18.endive';
const API = 'https://api.stripe.com';

export class StripeError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

type Params = Record<string, unknown>;

/** Form encoding of nested params, as the v1 API expects: a[b][0][c]=… */
export function formEncode(params: Params, prefix = ''): string[] {
  const out: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (Array.isArray(value)) {
      value.forEach((v, i) => {
        if (v !== null && typeof v === 'object') out.push(...formEncode(v as Params, `${name}[${i}]`));
        else out.push(`${encodeURIComponent(`${name}[${i}]`)}=${encodeURIComponent(String(v))}`);
      });
    } else if (typeof value === 'object') {
      out.push(...formEncode(value as Params, name));
    } else {
      out.push(`${encodeURIComponent(name)}=${encodeURIComponent(String(value))}`);
    }
  }
  return out;
}

async function send<T>(method: string, path: string, body: string | undefined, contentType: string, idempotencyKey?: string): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secret('STRIPE_SECRET_KEY')}`,
    'Stripe-Version': STRIPE_VERSION,
  };
  if (body !== undefined) headers['Content-Type'] = contentType;
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const res = await fetch(`${API}${path}`, { method, headers, body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = (data as { error?: { code?: string; type?: string; message?: string } }).error ?? {};
    throw new StripeError(res.status, err.code ?? err.type ?? 'stripe_error', err.message ?? `Stripe HTTP ${res.status}`);
  }
  return data as T;
}

/** v1 API (form-encoded). */
export function v1<T = Record<string, unknown>>(method: 'GET' | 'POST', path: string, params: Params = {}, idempotencyKey?: string) {
  const encoded = formEncode(params).join('&');
  if (method === 'GET') return send<T>('GET', encoded ? `${path}?${encoded}` : path, undefined, '', idempotencyKey);
  return send<T>('POST', path, encoded, 'application/x-www-form-urlencoded', idempotencyKey);
}

/** v2 API (JSON). */
export function v2<T = Record<string, unknown>>(method: 'GET' | 'POST', path: string, body?: Params, idempotencyKey?: string) {
  return send<T>(method, path, body === undefined ? undefined : JSON.stringify(body), 'application/json', idempotencyKey);
}

// ---------------------------------------------------------------------------
// Webhook signatures (Stripe-Signature: t=…,v1=…), HMAC-SHA256 with the endpoint secret, 5 minutes tolerance.
// ---------------------------------------------------------------------------
function hex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifySignature(payload: string, header: string | null, endpointSecret: string, now = Date.now(), toleranceS = 300) {
  if (!header) return false;
  const parts = header.split(',').map((p) => p.split('=') as [string, string]);
  const t = Number(parts.find(([k]) => k === 't')?.[1]);
  const signatures = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!Number.isFinite(t) || !signatures.length) return false;
  if (Math.abs(now / 1000 - t) > toleranceS) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(endpointSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${payload}`)));
  return signatures.some((s) => safeEqual(s, expected));
}

// ---------------------------------------------------------------------------
// Return URLs: only the app's own addresses (no open redirect).
// ---------------------------------------------------------------------------
// Main address 4petsgo.com since 06/12/2026 (app and site on one domain); 4petsgo.app and app.4petsgo.com stay
// accepted for pages still open there.
const ALLOWED_RETURN = [/^https:\/\/(www\.)?4petsgo\.com\//, /^https:\/\/(www\.)?4petsgo\.app\//, /^https:\/\/app\.4petsgo\.com\//, /^fourpetsgo:\/\//, /^http:\/\/localhost:\d+\//];

export function safeReturnUrl(url: unknown, fallback = 'https://4petsgo.com/'): string {
  return typeof url === 'string' && url.length < 500 && ALLOWED_RETURN.some((r) => r.test(url)) ? url : fallback;
}

export function withQuery(url: string, query: Record<string, string>): string {
  const extra = Object.entries(query).map(([k, v]) => `${k}=${v}`).join('&');
  return url + (url.includes('?') ? '&' : '?') + extra;
}

/** Connected account state for `stripe_accounts`, from a v2 account with configuration.recipient and requirements. */
export function accountState(account: Record<string, any>) {
  const balance = account?.configuration?.recipient?.capabilities?.stripe_balance ?? {};
  const entries: any[] = account?.requirements?.entries ?? [];
  return {
    transfers_enabled: balance?.stripe_transfers?.status === 'active',
    payouts_enabled: balance?.payouts?.status === 'active',
    requirements_due: entries.filter((e) => e?.awaiting_action_from === 'user').length,
  };
}

/**
 * Countries where a Pet Sitter can open their payouts account (Europe, 04/12/2026; same list as `pricing_config`;
 * Iceland is not served: Stripe refuses transfers there). Payouts are in euros everywhere but Switzerland (CHF);
 * verified in test mode (04/12/2026): accounts in euros with transfers requested are created in PL, SE, GB, NO, CZ, HU,
 * RO, DK, BG, HR and DE (Iceland refused).
 */
export const PAYOUT_COUNTRIES = [
  'FR', 'CH', 'LU', 'IE', 'DE', 'NL', 'BE', 'ES', 'SI', 'LT', 'PL', 'CY', 'PT', 'HR', 'GR', 'MT', 'CZ', 'SK', 'EE', 'HU',
  'RO', 'LV', 'BG', 'DK', 'GB', 'NO', 'SE', 'AT', 'FI', 'IT',
] as const;

/** The Stripe country and currency of a Pet Sitter's connected account, from their profile's country. */
export function payoutSetup(profileCountry: unknown): { country: string; currency: 'EUR' | 'CHF' } | undefined {
  const c = String(profileCountry ?? '').toUpperCase();
  if (!(PAYOUT_COUNTRIES as readonly string[]).includes(c)) return undefined;
  return { country: c, currency: c === 'CH' ? 'CHF' : 'EUR' };
}
