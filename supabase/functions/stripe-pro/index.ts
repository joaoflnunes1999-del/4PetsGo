// 4PetsGo Pro for Pet Sitters (founder's decisions, 03/12/2026 and 17/12/2026: 9.90 a month or 49.90 a year), web purchase with Stripe Billing.
// Body: { action: 'checkout', plan: 'monthly' | 'yearly', returnUrl } → Stripe Checkout URL (subscription);
//       { action: 'portal', returnUrl } → Stripe customer portal (cancel, card, invoices);
//       { action: 'refresh' } → reads the subscription from Stripe now (back from Checkout, before the webhook).
// Prices come from their lookup keys (pro_monthly_eur…), kept at PRO_PRICE_CENTS by `ensurePrice`; the member's
// country decides EUR or CHF.
// The subscription carries metadata { app: '4petsgo-pro', profile_id }: the webhook only ever trusts that.
import { guard, json, readJson } from '../_shared/guard.ts';
import { ensurePrice } from '../_shared/prices.ts';
import { PRO_APP, PRO_PRICE_CENTS, proLookupKey, subscriptionState, type ProPlan } from '../_shared/pro.ts';
import { safeReturnUrl, StripeError, v1, withQuery } from '../_shared/stripe.ts';

type Body = { action?: string; plan?: string; returnUrl?: string; flow?: string; withdrawalWaiver?: boolean };

Deno.serve(async (req) => {
  const g = await guard(req, 'stripe');
  if (g instanceof Response) return g;
  const { user, admin } = g;
  const body = await readJson<Body>(req, 4096);
  if (body instanceof Response) return body;

  const { data: me } = await admin.from('profiles').select('id, role, country').eq('id', user.id).maybeSingle();
  if (!me || me.role !== 'sitter') return json(403, { code: 'SITTERS_ONLY' });
  const { data: known } = await admin.from('stripe_customers').select('customer_id').eq('profile_id', user.id).maybeSingle();

  const sync = async (customerId: string) => {
    const list = await v1<{ data: unknown[] }>('GET', '/v1/subscriptions', { customer: customerId, status: 'all', limit: 5 });
    const state = list.data.map(subscriptionState).find((s) => s && s.profileId === user.id);
    if (!state) return null;
    const { error } = await admin.rpc('pro_sync_subscription', {
      p_profile: user.id, p_source: 'stripe', p_plan: state.plan, p_currency: state.currency, p_status: state.status,
      p_period_end: state.periodEnd, p_cancel_at_period_end: state.cancelAtPeriodEnd, p_stripe_subscription_id: state.subscriptionId,
    });
    if (error) throw error;
    return state;
  };

  try {
    if (body.action === 'refresh') {
      if (!known) return json(200, { pro: false });
      const state = await sync(known.customer_id);
      return json(200, { pro: !!state && ['active', 'trialing', 'past_due'].includes(state.status), state });
    }

    const back = safeReturnUrl(body.returnUrl, 'https://4petsgo.com/pro');

    if (body.action === 'portal') {
      if (!known) return json(409, { code: 'NO_SUBSCRIPTION' });
      // « Résilier votre contrat » (legal review, 31/12/2026): straight to Stripe's cancel page, ending at the period end.
      const live = body.flow === 'cancel' ? await sync(known.customer_id) : null;
      const cancel = live && ['active', 'trialing', 'past_due'].includes(live.status) && !live.cancelAtPeriodEnd;
      const session = await v1<{ url: string }>('POST', '/v1/billing_portal/sessions', {
        customer: known.customer_id,
        return_url: back,
        ...(cancel && live
          ? { flow_data: { type: 'subscription_cancel', subscription_cancel: { subscription: live.subscriptionId }, after_completion: { type: 'redirect', redirect: { return_url: back } } } }
          : {}),
      });
      return json(200, { url: session.url });
    }

    if (body.action !== 'checkout') return json(400, { code: 'UNKNOWN_ACTION' });
    // Legal right of withdrawal (Code de la consommation, L221-25): the member asks for an immediate start, kept as proof.
    if (body.withdrawalWaiver !== true) return json(400, { code: 'WAIVER_REQUIRED' });
    const waiverAt = new Date().toISOString();
    const plan: ProPlan = body.plan === 'yearly' ? 'yearly' : 'monthly';
    const { data: current } = await admin.from('sitter_profiles').select('pro_until').eq('id', user.id).maybeSingle();
    if (current?.pro_until && new Date(current.pro_until) > new Date()) return json(409, { code: 'ALREADY_PRO' });

    let customerId = known?.customer_id as string | undefined;
    if (!customerId) {
      const customer = await v1<{ id: string }>('POST', '/v1/customers', {
        email: user.email, metadata: { profile_id: user.id, app: PRO_APP },
      }, `pro-customer-${user.id}`);
      customerId = customer.id;
      const { error } = await admin.from('stripe_customers').insert({ profile_id: user.id, customer_id: customerId });
      if (error && !error.message.includes('duplicate')) throw error;
    }
    const price = await ensurePrice({
      key: proLookupKey(plan, me.country), cents: PRO_PRICE_CENTS[plan], currency: me.country === 'CH' ? 'chf' : 'eur',
      interval: plan === 'yearly' ? 'year' : 'month', siblingKey: proLookupKey(plan === 'yearly' ? 'monthly' : 'yearly', me.country),
    });
    if (!price) return json(503, { code: 'PRICE_MISSING' });
    const session = await v1<{ url: string }>('POST', '/v1/checkout/sessions', {
      mode: 'subscription',
      customer: customerId,
      client_reference_id: user.id,
      line_items: [{ price: price.id, quantity: 1 }],
      subscription_data: { metadata: { app: PRO_APP, profile_id: user.id, withdrawal_waiver_at: waiverAt } },
      metadata: { app: PRO_APP, profile_id: user.id },
      success_url: withQuery(back, { pro: 'success' }),
      cancel_url: withQuery(back, { pro: 'cancel' }),
      locale: 'auto',
    });
    return json(200, { url: session.url });
  } catch (e) {
    const status = e instanceof StripeError ? 502 : 500;
    console.error('stripe-pro', e);
    return json(status, { code: 'STRIPE_FAILED', message: e instanceof Error ? e.message : String(e) });
  }
});
