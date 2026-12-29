// Shared gate for every Edge Function that calls an external API (Stripe, Resend, push, geocoding…).
// Founder's rules (03/12/2026): secrets live only here, on the server; every external call is rate limited
// per member and counted against a per-member daily budget and a global monthly budget
// (public.consume_api_budget, configured in private.api_budgets).
import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2.49.4';

export type ApiName = 'stripe' | 'resend' | 'push' | 'geocoding' | 'registry';
export type Guarded = { user: User; admin: SupabaseClient };

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', ...headers } });
}

/** A secret from the function's environment (`supabase secrets set NAME=…`), never from the app. */
export function secret(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing secret ${name}`);
  return value;
}

/** Reads a JSON body of at most `maxBytes` (default 32 KB). Text fields are sanitized again by the database. */
export async function readJson<T>(req: Request, maxBytes = 32_768): Promise<T | Response> {
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > maxBytes) return json(413, { code: 'PAYLOAD_TOO_LARGE' });
  const text = await req.text();
  if (new TextEncoder().encode(text).length > maxBytes) return json(413, { code: 'PAYLOAD_TOO_LARGE' });
  try {
    return JSON.parse(text) as T;
  } catch {
    return json(400, { code: 'INVALID_JSON' });
  }
}

const STATUS_BY_CODE: Record<string, number> = {
  RATE_LIMITED: 429,
  API_DAILY_LIMIT: 429,
  API_BUDGET_EXHAUSTED: 503,
  API_DISABLED: 503,
};

/**
 * Call first in every function that reaches an external API:
 *   const g = await guard(req, 'resend'); if (g instanceof Response) return g;
 * Authenticates the member from their JWT, then consumes `units` of the API's budget. Returns the member and a
 * service-role client (server only), or the error response to send back (401, 429, 503).
 */
export async function guard(req: Request, api: ApiName, units = 1): Promise<Guarded | Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json(405, { code: 'METHOD_NOT_ALLOWED' });
  const url = secret('SUPABASE_URL');
  const authorization = req.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return json(401, { code: 'UNAUTHENTICATED' });

  const asMember = createClient(url, secret('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await asMember.auth.getUser();
  if (error || !data.user) return json(401, { code: 'UNAUTHENTICATED' });

  const admin = createClient(url, secret('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: budgetError } = await admin.rpc('consume_api_budget', { p_api: api, p_member: data.user.id, p_units: units });
  if (budgetError) {
    const code = Object.keys(STATUS_BY_CODE).find((c) => budgetError.message.includes(c)) ?? 'BUDGET_CHECK_FAILED';
    return json(STATUS_BY_CODE[code] ?? 500, { code, message: budgetError.message });
  }
  return { user: data.user, admin };
}
