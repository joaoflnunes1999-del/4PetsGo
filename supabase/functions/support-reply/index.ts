// The support's reply to a ticket (founder's request of 31/12/2026). Body: { ticket, body }.
// The database writes the reply with the admin's own session (public.admin_reply_ticket: admin + second factor),
// then this function e-mails the member, in their language, that a reply waits in the app (never the reply itself).
// The member also sees it live in the app (Realtime on support_messages).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

import { guard, json, readJson, secret } from '../_shared/guard.ts';
import { emailLang } from '../_shared/lang.ts';
import { sendMail } from '../_shared/resend.ts';
import { supportReplyEmail, type SupportKind } from '../_shared/supportEmail.ts';

type Body = { ticket?: string; body?: string };

Deno.serve(async (req) => {
  const g = await guard(req, 'resend');
  if (g instanceof Response) return g;
  const body = await readJson<Body>(req, 8192);
  if (body instanceof Response) return body;
  if (!body.ticket || !body.body?.trim()) return json(400, { code: 'TEXT_REQUIRED' });
  const asAdmin = createClient(secret('SUPABASE_URL'), secret('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '', 'X-Client-Info': '4petsgo/server' } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await asAdmin.rpc('admin_reply_ticket', { p_ticket: body.ticket, p_body: body.body });
  if (error) {
    const code = ['ADMIN_REQUIRED', 'MFA_REQUIRED', 'NOT_FOUND', 'TICKET_CLOSED', 'TEXT_REQUIRED'].find((c) => error.message.includes(c)) ?? 'REPLY_FAILED';
    console.error('admin_reply_ticket', error.message);
    return json(code.endsWith('REQUIRED') && code !== 'TEXT_REQUIRED' ? 403 : code === 'NOT_FOUND' ? 404 : code === 'REPLY_FAILED' ? 500 : 409, { code });
  }
  // The reply is saved either way; the admin sees whether the e-mail left.
  const { data: d, error: detailsError } = await g.admin.rpc('support_reply_email_details', { p_ticket: body.ticket });
  if (detailsError || !d) {
    console.error('support_reply_email_details', detailsError?.message);
    return json(200, { replied: true, emailed: false });
  }
  if (d.deleted || !d.email) return json(200, { replied: true, emailed: false, reason: 'NO_EMAIL' });
  const lang = emailLang(d.language, d.country);
  try {
    const mail = supportReplyEmail({ lang, firstName: d.first_name ?? '', number: d.number, kind: d.kind as SupportKind, ticketId: body.ticket });
    // One e-mail per ticket and per minute at most: two replies sent together give one e-mail.
    await sendMail(d.email, mail, `support-${body.ticket}-${Math.floor(Date.now() / 60_000)}`);
    return json(200, { replied: true, emailed: true, number: d.number });
  } catch (e) {
    console.error('support e-mail', String(e));
    return json(200, { replied: true, emailed: false, reason: 'EMAIL_FAILED' });
  }
});
