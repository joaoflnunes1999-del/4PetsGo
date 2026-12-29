// The Owner pays a locked mission: price + 4PetsGo fee (pricing_config), amounts from the database only (stripe_checkout_quote).
// Stripe Checkout (card, Apple Pay, Google Pay…) on 4PetsGo's own account: separate charges and transfers, the money
// stays with 4PetsGo until the end-of-mission code. The paid webhook confirms the mission.
// Body: { missionId, returnUrl } → { url }.
import { guard, json, readJson } from '../_shared/guard.ts';
import { safeReturnUrl, StripeError, v1, withQuery } from '../_shared/stripe.ts';

type Body = { missionId?: string; returnUrl?: string; locale?: string };

const SERVICE: Record<string, string> = { boarding: 'Garde à domicile', homeVisits: 'Visites à domicile', dogWalking: 'Promenade' };
const LOCALES = new Set(['fr', 'en', 'de', 'es', 'nl', 'pt']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  const g = await guard(req, 'stripe');
  if (g instanceof Response) return g;
  const { user, admin } = g;
  const body = await readJson<Body>(req, 4096);
  if (body instanceof Response) return body;
  if (!body.missionId || !UUID.test(body.missionId)) return json(400, { code: 'INVALID_MISSION' });

  const { data: quote, error } = await admin.rpc('stripe_checkout_quote', { p_mission_id: body.missionId, p_owner: user.id }).single();
  if (error) {
    const code = ['FORBIDDEN', 'INVALID_STATUS', 'ALREADY_PAID', 'PAYMENT_TOO_EARLY', 'TRIAL_DATE_PASSED', 'SITTER_ADDRESS_MISSING', 'ADDRESS_REQUIRED'].find((c) => error.message.includes(c));
    return json(code === 'FORBIDDEN' ? 403 : 409, { code: code ?? 'QUOTE_FAILED' });
  }
  const q = quote as {
    price_cents: number; owner_fee_cents: number; amount_cents: number; currency: string;
    service: string; start_date: string; end_date: string; sitter_handle: string | null; request_id: string;
  };

  try {
    // A previous unpaid Checkout of this mission is closed first: only one can ever be paid.
    const { data: previous } = await admin.from('mission_payments').select('checkout_session_id, status').eq('mission_id', body.missionId).maybeSingle();
    if (previous?.status === 'paid') return json(409, { code: 'ALREADY_PAID' });
    if (previous?.status === 'open' && previous.checkout_session_id) {
      await v1('POST', `/v1/checkout/sessions/${previous.checkout_session_id}/expire`).catch(() => undefined);
    }

    const back = safeReturnUrl(body.returnUrl);
    const currency = q.currency.toLowerCase();
    const session = await v1<{ id: string; url: string }>('POST', '/v1/checkout/sessions', {
      mode: 'payment',
      locale: LOCALES.has(body.locale ?? '') ? body.locale : 'auto',
      customer_email: user.email,
      client_reference_id: body.missionId,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency,
            unit_amount: q.price_cents,
            product_data: {
              name: `${SERVICE[q.service] ?? 'Mission'}${q.sitter_handle ? ` · @${q.sitter_handle}` : ''}`,
              description: `${q.start_date} → ${q.end_date} · ${q.request_id}`,
            },
          },
        },
        {
          quantity: 1,
          price_data: { currency, unit_amount: q.owner_fee_cents, product_data: { name: 'Frais de service 4PetsGo' } },
        },
      ],
      payment_intent_data: {
        transfer_group: body.missionId,
        description: `4PetsGo ${q.request_id}`,
        metadata: { mission_id: body.missionId, request_id: q.request_id },
      },
      metadata: { mission_id: body.missionId, request_id: q.request_id },
      success_url: withQuery(back, { paid: '1' }),
      cancel_url: withQuery(back, { paid: '0' }),
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    });

    const { error: saveError } = await admin.from('mission_payments').upsert({
      mission_id: body.missionId,
      owner_id: user.id,
      checkout_session_id: session.id,
      amount_cents: q.amount_cents,
      currency: q.currency,
      status: 'open',
      updated_at: new Date().toISOString(),
    });
    if (saveError) throw saveError;
    return json(200, { url: session.url });
  } catch (e) {
    console.error('stripe-checkout', e);
    return json(e instanceof StripeError ? 502 : 500, { code: 'STRIPE_FAILED' });
  }
});
