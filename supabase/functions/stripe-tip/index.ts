// The Owner leaves a tip at the end of a mission (founder's decisions of 19/12/2026): a separate Stripe Checkout on
// 4PetsGo's own account, amounts from the database only (tip_quote: 5 % + 0,25 of payment fees, 2 to 100, once per
// mission, within 14 days of the end). The webhook marks it paid and the net amount is transferred to the Sitter.
// Body: { missionId, amountCents, returnUrl, locale } → { url }.
import { guard, json, readJson } from '../_shared/guard.ts';
import { safeReturnUrl, StripeError, v1, withQuery } from '../_shared/stripe.ts';

type Body = { missionId?: string; amountCents?: number; returnUrl?: string; locale?: string };

const LOCALES = new Set(['fr', 'en', 'de', 'es', 'nl', 'it', 'pt']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const QUOTE_ERRORS = ['FORBIDDEN', 'INVALID_STATUS', 'TIP_WINDOW_CLOSED', 'NOT_PAID', 'TIP_ALREADY_SENT', 'TIP_SITTER_GONE', 'TIP_AMOUNT_INVALID'];

Deno.serve(async (req) => {
  const g = await guard(req, 'stripe');
  if (g instanceof Response) return g;
  const { user, admin } = g;
  const body = await readJson<Body>(req, 4096);
  if (body instanceof Response) return body;
  if (!body.missionId || !UUID.test(body.missionId)) return json(400, { code: 'INVALID_MISSION' });
  if (!Number.isInteger(body.amountCents)) return json(400, { code: 'TIP_AMOUNT_INVALID' });

  const { data: quote, error } = await admin
    .rpc('tip_quote', { p_mission_id: body.missionId, p_owner: user.id, p_amount: body.amountCents })
    .single();
  if (error) {
    const code = QUOTE_ERRORS.find((c) => error.message.includes(c));
    return json(code === 'FORBIDDEN' ? 403 : 409, { code: code ?? 'QUOTE_FAILED' });
  }
  const q = quote as { amount_cents: number; fee_cents: number; net_cents: number; currency: string; sitter_id: string; sitter_handle: string | null; request_id: string };

  try {
    // A previous unpaid Checkout of this tip is closed first: only one can ever be paid.
    const { data: previous } = await admin.from('mission_tips').select('checkout_session_id, status').eq('mission_id', body.missionId).maybeSingle();
    if (previous?.status === 'open' && previous.checkout_session_id) {
      await v1('POST', `/v1/checkout/sessions/${previous.checkout_session_id}/expire`).catch(() => undefined);
    }

    const back = safeReturnUrl(body.returnUrl);
    const handle = q.sitter_handle ? `@${q.sitter_handle}` : 'Pet Sitter';
    const money = (c: number) => `${(c / 100).toFixed(2).replace('.', ',')} ${q.currency === 'EUR' ? '€' : 'CHF'}`;
    const metadata = { kind: 'tip', mission_id: body.missionId, request_id: q.request_id };
    const session = await v1<{ id: string; url: string }>('POST', '/v1/checkout/sessions', {
      mode: 'payment',
      locale: LOCALES.has(body.locale ?? '') ? body.locale : 'auto',
      customer_email: user.email,
      client_reference_id: body.missionId,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: q.currency.toLowerCase(),
            unit_amount: q.amount_cents,
            product_data: {
              name: `Pourboire · ${handle}`,
              description: `${handle} reçoit ${money(q.net_cents)} · frais de paiement ${money(q.fee_cents)} · ${q.request_id}`,
            },
          },
        },
      ],
      payment_intent_data: { description: `4PetsGo pourboire ${q.request_id}`, metadata },
      metadata,
      success_url: withQuery(back, { tip: '1' }),
      cancel_url: withQuery(back, { tip: '0' }),
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    });

    const { error: saveError } = await admin.from('mission_tips').upsert({
      mission_id: body.missionId,
      owner_id: user.id,
      sitter_id: q.sitter_id,
      amount_cents: q.amount_cents,
      fee_cents: q.fee_cents,
      net_cents: q.net_cents,
      currency: q.currency,
      status: 'open',
      checkout_session_id: session.id,
      updated_at: new Date().toISOString(),
    });
    if (saveError) throw saveError;
    return json(200, { url: session.url });
  } catch (e) {
    console.error('stripe-tip', e);
    return json(e instanceof StripeError ? 502 : 500, { code: 'STRIPE_FAILED' });
  }
});
