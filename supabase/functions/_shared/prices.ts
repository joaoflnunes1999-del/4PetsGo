// Subscription prices kept in step with the amounts decided in code (Pro, Owner Club). A Stripe price's amount can
// never change: when the amount here differs from the live price of a lookup key, a new price is created on the same
// product and takes the key over (`transfer_lookup_key`); existing subscriptions keep the price they were sold at.
// A missing key is created on the product of a sibling price (e.g. the Club monthly on the Club yearly's product).
import { v1 } from './stripe.ts';

export type LivePrice = { id: string; product: string; unit_amount: number | null };
export type PriceSpec = { key: string; cents: number; currency: 'eur' | 'chf'; interval: 'month' | 'year'; siblingKey?: string };

/** What to do with the live price of a key: use it, or create the right one (pure, tested in prices_test.ts). */
export function priceAction(live: LivePrice | undefined, cents: number): 'use' | 'create' {
  return live && live.unit_amount === cents ? 'use' : 'create';
}

const find = async (key: string) =>
  (await v1<{ data: LivePrice[] }>('GET', '/v1/prices', { lookup_keys: [key], active: true, limit: 1 })).data[0];

export async function ensurePrice(spec: PriceSpec): Promise<LivePrice | undefined> {
  const live = await find(spec.key);
  if (priceAction(live, spec.cents) === 'use') return live;
  const product = live?.product ?? (spec.siblingKey ? (await find(spec.siblingKey))?.product : undefined);
  if (!product) return undefined;
  return v1<LivePrice>('POST', '/v1/prices', {
    product, unit_amount: spec.cents, currency: spec.currency, recurring: { interval: spec.interval },
    lookup_key: spec.key, transfer_lookup_key: true,
  }, `price-${spec.key}-${spec.cents}`);
}
