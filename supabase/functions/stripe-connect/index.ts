// Pet Sitter payouts set-up: creates their Stripe connected account (Accounts v2, Express dashboard, 4PetsGo owns
// fees and losses: separate charges and transfers), opens Stripe's onboarding (identity, bank account), refreshes
// its state, and opens the Express dashboard. Body: { action: 'onboard' | 'refresh' | 'dashboard', returnUrl }.
import { guard, json, readJson } from '../_shared/guard.ts';
import { accountState, payoutSetup, safeReturnUrl, StripeError, v1, v2, withQuery } from '../_shared/stripe.ts';

type Body = { action?: string; returnUrl?: string };

Deno.serve(async (req) => {
  const g = await guard(req, 'stripe');
  if (g instanceof Response) return g;
  const { user, admin } = g;
  const body = await readJson<Body>(req, 4096);
  if (body instanceof Response) return body;

  const { data: sitter } = await admin
    .from('profiles')
    .select('id, role, country, handle')
    .eq('id', user.id)
    .maybeSingle();
  if (!sitter || sitter.role !== 'sitter') return json(403, { code: 'SITTERS_ONLY' });
  const { data: existing } = await admin.from('stripe_accounts').select('*').eq('profile_id', user.id).maybeSingle();

  try {
    const refresh = async (accountId: string) => {
      const account = await v2<Record<string, unknown>>(
        'GET',
        `/v2/core/accounts/${accountId}?include=configuration.recipient&include=requirements`,
      );
      const state = accountState(account);
      await admin.from('stripe_accounts').update({ ...state, updated_at: new Date().toISOString() }).eq('profile_id', user.id);
      // Transfers that were waiting for this account can go now.
      if (state.transfers_enabled) await admin.rpc('stripe_account_ready', { p_profile: user.id });
      return state;
    };

    if (body.action === 'refresh') {
      if (!existing) return json(200, { connected: false });
      return json(200, { connected: true, ...(await refresh(existing.account_id)) });
    }

    if (body.action === 'dashboard') {
      if (!existing) return json(409, { code: 'NO_ACCOUNT' });
      const link = await v1<{ url: string }>('POST', `/v1/accounts/${existing.account_id}/login_links`);
      return json(200, { url: link.url });
    }

    if (body.action !== 'onboard') return json(400, { code: 'UNKNOWN_ACTION' });
    // DAC7 (29/12/2026): a Pet Sitter living in the EU gives their tax number (or has a verified business) first.
    const { data: taxOk, error: taxError } = await admin.rpc('tax_info_ok', { p_profile: user.id });
    if (taxError) throw taxError;
    if (!taxOk) return json(409, { code: 'TAX_INFO_REQUIRED' });
    let accountId = existing?.account_id as string | undefined;
    if (!accountId) {
      // The Pet Sitter's own country (Europe, 04/12/2026); paid in euros, or in francs in Switzerland.
      const setup = payoutSetup(sitter.country);
      if (!setup) return json(409, { code: 'COUNTRY_NOT_SERVED' });
      const { country, currency } = setup;
      const account = await v2<{ id: string }>('POST', '/v2/core/accounts', {
        contact_email: user.email,
        display_name: sitter.handle ?? undefined,
        dashboard: 'express',
        identity: { country: country.toLowerCase(), entity_type: 'individual' },
        configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } } },
        defaults: {
          currency: currency.toLowerCase(),
          responsibilities: { fees_collector: 'application', losses_collector: 'application' },
        },
        metadata: { profile_id: user.id },
      }, `account-${user.id}`);
      accountId = account.id;
      const { error } = await admin.from('stripe_accounts').insert({ profile_id: user.id, account_id: accountId, country, currency });
      if (error && !error.message.includes('duplicate')) throw error;
    }
    const back = safeReturnUrl(body.returnUrl);
    const link = await v2<{ url: string }>('POST', '/v2/core/account_links', {
      account: accountId,
      use_case: {
        type: 'account_onboarding',
        account_onboarding: {
          return_url: withQuery(back, { stripe: 'return' }),
          refresh_url: withQuery(back, { stripe: 'refresh' }),
        },
      },
    });
    return json(200, { url: link.url });
  } catch (e) {
    const status = e instanceof StripeError ? 502 : 500;
    console.error('stripe-connect', e);
    return json(status, { code: 'STRIPE_FAILED', message: e instanceof Error ? e.message : String(e) });
  }
});
