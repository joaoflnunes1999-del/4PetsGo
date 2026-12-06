// Supabase « Send Email Hook » (founder's report, 06/12/2026: the confirmation e-mail went to spam). Supabase Auth
// calls this function instead of sending its own template; the e-mail leaves through Resend from
// no-reply@4petsgo.com, in the member's language, with our design, a plain-text version and links on 4petsgo.com
// (`_shared/authEmail.ts`). Signed by Supabase (secret SEND_EMAIL_HOOK_SECRET, « v1,whsec_… »): nobody else can call it.
// Switched on in Supabase › Authentication › Hooks › Send Email (HTTPS, this function's URL).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

import { authEmail, authLang, authLink, checkHook, hookKeys, type AuthAction } from '../_shared/authEmail.ts';
import { secret } from '../_shared/guard.ts';

type Payload = {
  user: { id: string; email: string; new_email?: string; user_metadata?: Record<string, unknown> };
  email_data: { token: string; token_hash: string; redirect_to?: string; email_action_type: string; token_new?: string; token_hash_new?: string };
};

const fail = (status: number, message: string) =>
  new Response(JSON.stringify({ error: { http_code: status, message } }), { status, headers: { 'Content-Type': 'application/json' } });

const ACTIONS: AuthAction[] = ['signup', 'recovery', 'magiclink', 'email_change', 'invite', 'reauthentication'];

async function send(to: string, mail: { subject: string; html: string; text: string }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${secret('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: '4PetsGo <no-reply@4petsgo.com>', to: [to], subject: mail.subject, html: mail.html, text: mail.text }),
  });
  if (!res.ok) throw new Error(`RESEND_${res.status}: ${(await res.text()).slice(0, 300)}`);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return fail(405, 'Method not allowed');
  const body = await req.text();
  const hookSecret = secret('SEND_EMAIL_HOOK_SECRET');
  const check = await checkHook(hookSecret, req.headers, body);
  if (check !== 'ok') {
    // The reason and the shape of the saved secret, never its value.
    const shape = hookSecret.trim().startsWith('v1,whsec_') ? 'v1,whsec_' : hookSecret.trim().startsWith('whsec_') ? 'whsec_' : 'other';
    console.error('auth-email signature refused', JSON.stringify({ check, shape, keys: hookKeys(hookSecret).length, length: hookSecret.length }));
    return fail(401, `Invalid signature (${check})`);
  }
  let p: Payload;
  try {
    p = JSON.parse(body);
  } catch {
    return fail(400, 'Invalid JSON');
  }
  const action = p.email_data?.email_action_type as AuthAction;
  if (!ACTIONS.includes(action)) return fail(400, `Unknown e-mail type ${p.email_data?.email_action_type}`);

  // Language and first name: the profile if it exists, else what the sign-up sent, else the Google/Apple name.
  const meta = p.user.user_metadata ?? {};
  const pending = (meta.pending_signup ?? {}) as { owner?: { firstName?: string }; sitter?: { firstName?: string } };
  let profile: { language?: string; country?: string; first_name?: string } | null = null;
  try {
    const admin = createClient(secret('SUPABASE_URL'), secret('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
    const { data } = await admin.from('profiles').select('language, country, first_name').eq('id', p.user.id).maybeSingle();
    profile = data;
  } catch {
    // Never block an account e-mail for this: French and no name.
  }
  const lang = authLang(profile?.language, meta.lang as string, profile?.country);
  const firstName = profile?.first_name ?? pending.owner?.firstName ?? pending.sitter?.firstName ?? (meta.given_name as string) ?? String(meta.full_name ?? meta.name ?? '').split(' ')[0];
  const d = p.email_data;

  try {
    if (action === 'reauthentication') {
      await send(p.user.email, authEmail({ action, lang, firstName, code: d.token }));
    } else if (action === 'email_change' && d.token_hash_new) {
      // Secure change of address: one e-mail to each address (Supabase's naming: token_hash_new goes to the current one).
      await send(p.user.email, authEmail({ action, lang, firstName, link: authLink(action, d.token_hash_new, d.redirect_to) }));
      if (p.user.new_email) await send(p.user.new_email, authEmail({ action, lang, firstName, link: authLink(action, d.token_hash, d.redirect_to) }));
    } else {
      const to = action === 'email_change' && p.user.new_email ? p.user.new_email : p.user.email;
      await send(to, authEmail({ action, lang, firstName, link: authLink(action, d.token_hash, d.redirect_to) }));
    }
  } catch (e) {
    console.error('auth-email send failed', String(e));
    return fail(500, String(e));
  }
  return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
});
