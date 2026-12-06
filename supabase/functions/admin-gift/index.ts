// Memberships given by the admin (founder's request, 06/12/2026). Body:
//   { action: 'grant', email, months } → gives Owner Club (Owner) or 4PetsGo Pro (Pet Sitter) for 1, 3, 6, 9 or 12
//     months (database: public.admin_grant_membership, admin + second factor), then sends the congratulations
//     e-mail in the member's language through Resend.
//   { action: 'test', kind, months, lang } → sends a sample of that e-mail to the admin's own address, gives nothing.
// The admin rights and the second factor are checked by the database with the admin's own session.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

import { giftEmail, giftLang, GIFT_LANGS, GIFT_MONTHS, type GiftKind, type GiftLang } from '../_shared/giftEmail.ts';
import { guard, json, readJson, secret } from '../_shared/guard.ts';

type Body = { action?: string; email?: string; months?: number; kind?: GiftKind; lang?: GiftLang };

async function sendMail(to: string, mail: { subject: string; html: string; text: string }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${secret('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: '4PetsGo <no-reply@4petsgo.com>', to: [to], subject: mail.subject, html: mail.html, text: mail.text }),
  });
  if (!res.ok) throw new Error(`RESEND_${res.status}: ${(await res.text()).slice(0, 300)}`);
  return ((await res.json()) as { id?: string }).id ?? null;
}

Deno.serve(async (req) => {
  const g = await guard(req, 'resend');
  if (g instanceof Response) return g;
  const body = await readJson<Body>(req, 4096);
  if (body instanceof Response) return body;
  // The admin's own session: the database checks admin + second factor on every call.
  const asAdmin = createClient(secret('SUPABASE_URL'), secret('SUPABASE_ANON_KEY'), {
    // « 4petsgo/server »: the database refuses writes from clients without the app's version tag (check_request,
    // min_app_version); this function speaks for the admin, so it names itself.
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '', 'X-Client-Info': '4petsgo/server' } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const months = Number(body.months);
  if (!(GIFT_MONTHS as readonly number[]).includes(months)) return json(400, { code: 'INVALID_DURATION' });

  if (body.action === 'test') {
    const { data: status, error: statusError } = await asAdmin.rpc('my_admin_status');
    if (statusError) console.error('my_admin_status', statusError.message);
    if (!status?.admin) return json(403, { code: 'ADMIN_REQUIRED' });
    if (!status?.mfa) return json(403, { code: 'MFA_REQUIRED' });
    const kind: GiftKind = body.kind === 'pro' ? 'pro' : 'club';
    const lang = GIFT_LANGS.includes(body.lang as GiftLang) ? (body.lang as GiftLang) : 'fr';
    const until = new Date(Date.now() + months * 30.44 * 86_400_000).toISOString();
    try {
      const id = await sendMail(g.user.email!, giftEmail({ kind, lang, firstName: 'João', months, until }));
      return json(200, { sent: true, to: g.user.email, id });
    } catch (e) {
      return json(502, { code: 'EMAIL_FAILED', message: String(e) });
    }
  }

  if (body.action !== 'grant' || !body.email) return json(400, { code: 'UNKNOWN_ACTION' });
  const { data: gift, error } = await asAdmin.rpc('admin_grant_membership', { p_email: body.email, p_months: months });
  if (error) {
    const code = ['ADMIN_REQUIRED', 'MFA_REQUIRED', 'MEMBER_NOT_FOUND', 'INVALID_DURATION', 'RATE_LIMITED'].find((c) => error.message.includes(c)) ?? 'GRANT_FAILED';
    console.error('admin_grant_membership', error.message);
    return json(code === 'MEMBER_NOT_FOUND' ? 404 : code === 'RATE_LIMITED' ? 429 : code.endsWith('REQUIRED') ? 403 : 500, { code, message: error.message });
  }
  const lang = giftLang(gift.language, gift.country);
  try {
    const id = await sendMail(gift.email, giftEmail({ kind: gift.kind, lang, firstName: gift.first_name ?? '', months, until: gift.until }));
    return json(200, { gift, emailed: true, lang, id });
  } catch (e) {
    // The membership is given either way; the admin sees that the e-mail failed.
    console.error('gift e-mail', String(e));
    return json(200, { gift, emailed: false, lang, error: String(e) });
  }
});
