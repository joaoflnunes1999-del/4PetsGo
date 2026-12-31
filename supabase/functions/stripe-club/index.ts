// Owner Club (founder's decisions, 03/12/2026 and 17/12/2026): yearly (49.90 € or CHF 49.90) or monthly (9.90)
// subscription for Owners, web purchase with Stripe Billing.
// Body: { action: 'checkout', plan: 'yearly' | 'monthly', returnUrl } → Stripe Checkout URL (subscription);
//       { action: 'portal', returnUrl } → Stripe customer portal (cancel, card, invoices);
//       { action: 'refresh' } → reads the subscription from Stripe now (back from Checkout, before the webhook).
// The subscription carries metadata { app: '4petsgo-club', profile_id }: the webhook only ever trusts that.
import { guard, json, readJson } from '../_shared/guard.ts';
import { ensurePrice } from '../_shared/prices.ts';
import { CLUB_APP, CLUB_PRICE_CENTS, clubLookupKey, clubSubscriptionState, type ProPlan } from '../_shared/pro.ts';
import { safeReturnUrl, StripeError, v1, withQuery } from '../_shared/stripe.ts';

type Body = { action?: string; plan?: string; returnUrl?: string; flow?: string; withdrawalWaiver?: boolean };

Deno.serve(async (req) => {
  const g = await guard(req, 'stripe');
  if (g instanceof Response) return g;
  const { user, admin } = g;
  const body = await readJson<Body>(req, 4096);
  if (body instanceof Response) return body;

  const { data: me } = await admin.from('profiles').select('id, role, country, club_until').eq('id', user.id).maybeSingle();
  if (!me || me.role !== 'owner') return json(403, { code: 'OWNERS_ONLY' });
  const { data: known } = await admin.from('stripe_customers').select('customer_id').eq('profile_id', user.id).maybeSingle();

  const sync = async (customerId: string) => {
    const list = await v1<{ data: unknown[] }>('GET', '/v1/subscriptions', { customer: customerId, status: 'all', limit: 10 });
    const state = list.data.map(clubSubscriptionState).find((s) => s && s.profileId === user.id);
    if (!state) return null;
    const { error } = await admin.rpc('club_sync_subscription', {
      p_profile: user.id, p_source: 'stripe', p_plan: state.plan, p_currency: state.currency, p_status: state.status,
      p_period_end: state.periodEnd, p_cancel_at_period_end: state.cancelAtPeriodEnd, p_stripe_subscription_id: state.subscriptionId,
    });
    if (error) throw error;
    return state;
  };

  try {
    if (body.action === 'refresh') {
      if (!known) return json(200, { club: false });
      const state = await sync(known.customer_id);
      return json(200, { club: !!state && ['active', 'trialing', 'past_due'].includes(state.status), state });
    }

    const back = safeReturnUrl(body.returnUrl, 'https://4petsgo.com/owner-club');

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
    if (me.club_until && new Date(me.club_until) > new Date()) return json(409, { code: 'ALREADY_MEMBER' });

    let customerId = known?.customer_id as string | undefined;
    if (!customerId) {
      const customer = await v1<{ id: string }>('POST', '/v1/customers', {
        email: user.email, metadata: { profile_id: user.id, app: CLUB_APP },
      }, `club-customer-${user.id}`);
      customerId = customer.id;
      const { error } = await admin.from('stripe_customers').insert({ profile_id: user.id, customer_id: customerId });
      if (error && !error.message.includes('duplicate')) throw error;
    }
    const plan: ProPlan = body.plan === 'monthly' ? 'monthly' : 'yearly';
    const price = await ensurePrice({
      key: clubLookupKey(plan, me.country), cents: CLUB_PRICE_CENTS[plan], currency: me.country === 'CH' ? 'chf' : 'eur',
      interval: plan === 'yearly' ? 'year' : 'month', siblingKey: clubLookupKey('yearly', me.country),
    });
    if (!price) return json(503, { code: 'PRICE_MISSING' });
    const session = await v1<{ url: string }>('POST', '/v1/checkout/sessions', {
      mode: 'subscription',
      customer: customerId,
      client_reference_id: user.id,
      line_items: [{ price: price.id, quantity: 1 }],
      subscription_data: { metadata: { app: CLUB_APP, profile_id: user.id, withdrawal_waiver_at: waiverAt } },
      metadata: { app: CLUB_APP, profile_id: user.id },
      success_url: withQuery(back, { club: 'success' }),
      cancel_url: withQuery(back, { club: 'cancel' }),
      locale: 'auto',
    });
    return json(200, { url: session.url });
  } catch (e) {
    const status = e instanceof StripeError ? 502 : 500;
    console.error('stripe-club', e);
    return json(status, { code: 'STRIPE_FAILED', message: e instanceof Error ? e.message : String(e) });
  }
});
