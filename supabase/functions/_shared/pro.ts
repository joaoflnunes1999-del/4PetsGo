// 4PetsGo Pro (Stripe side): reading subscriptions and invoices whatever the API version's shape, and the price
// lookup keys created in the dashboard (product "4PetsGo Pro": pro_monthly_eur, pro_yearly_eur, pro_monthly_chf,
// pro_yearly_chf). Pure and tested (pro_test.ts).

export type ProPlan = 'monthly' | 'yearly';
export const PRO_APP = '4petsgo-pro';

/** Pro prices (founder's decisions: 9.90 a month, 03/12/2026; 49.90 a year, 17/12/2026), same amounts in CHF. */
export const PRO_PRICE_CENTS: Record<ProPlan, number> = { monthly: 990, yearly: 4990 };

export function proLookupKey(plan: ProPlan, country: string): string {
  return `pro_${plan}_${country === 'CH' ? 'chf' : 'eur'}`;
}

export type ProState = {
  profileId?: string;
  plan: ProPlan;
  currency: 'EUR' | 'CHF';
  status: string;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  subscriptionId: string;
};

// deno-lint-ignore no-explicit-any
export function subscriptionState(sub: any): ProState | undefined {
  return readSubscription(sub, PRO_APP);
}

/**
 * Owner Club: yearly (founder's decision, 03/12/2026, 49.90) or monthly (founder's decision, 17/12/2026, 9.90), lookup
 * keys club_{yearly|monthly}_{eur|chf}, same amounts in EUR and CHF (kept in step with Stripe by `ensurePrice`).
 */
export const CLUB_APP = '4petsgo-club';
export const CLUB_PRICE_CENTS: Record<ProPlan, number> = { yearly: 4990, monthly: 990 };
export function clubLookupKey(plan: ProPlan, country: string): string {
  return `club_${plan}_${country === 'CH' ? 'chf' : 'eur'}`;
}
// deno-lint-ignore no-explicit-any
export function clubSubscriptionState(sub: any): ProState | undefined {
  return readSubscription(sub, CLUB_APP);
}

// deno-lint-ignore no-explicit-any
function readSubscription(sub: any, app: string): ProState | undefined {
  if (!sub || sub.object !== 'subscription') return undefined;
  if (sub.metadata?.app !== app) return undefined; // another kind of subscription: not this one
  const item = sub.items?.data?.[0];
  const interval = item?.price?.recurring?.interval ?? item?.plan?.interval;
  // Newer API versions carry the period on the item, older ones on the subscription.
  const end = item?.current_period_end ?? sub.current_period_end;
  return {
    profileId: sub.metadata?.profile_id,
    plan: interval === 'year' ? 'yearly' : 'monthly',
    currency: String(sub.currency ?? item?.price?.currency ?? 'eur').toUpperCase() === 'CHF' ? 'CHF' : 'EUR',
    status: String(sub.status),
    periodEnd: typeof end === 'number' ? new Date(end * 1000).toISOString() : null,
    cancelAtPeriodEnd: !!sub.cancel_at_period_end,
    subscriptionId: String(sub.id),
  };
}

/** The subscription an invoice belongs to (top level in older API versions, under parent in newer ones). */
// deno-lint-ignore no-explicit-any
export function invoiceSubscriptionId(inv: any): string | undefined {
  const s = inv?.subscription ?? inv?.parent?.subscription_details?.subscription;
  return typeof s === 'string' ? s : s?.id;
}
