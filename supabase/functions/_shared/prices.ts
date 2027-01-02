// Subscription prices kept in step with the amounts decided in code (Pro, Owner Club). A Stripe price's amount can
// never change: when the amount here differs from the live price of a lookup key, a new price is created on the same
// product and takes the key over (`transfer_lookup_key`); existing subscriptions keep the price they were sold at.
// A missing key is created on its product, which has a fixed id and is created too the first time (founder's decision
// of 02/01/2027, going live: the live account starts without products).
import { StripeError, v1 } from './stripe.ts';

export type LivePrice = { id: string; product: string; unit_amount: number | null };
export type Product = { id: string; name: string };
export type PriceSpec = { key: string; cents: number; currency: 'eur' | 'chf'; interval: 'month' | 'year'; product: Product };

/** The subscription products, the same in test and live mode (Stripe accepts our own product ids). */
export const PLUS_PRODUCT: Product = { id: 'fourpetsgo_plus', name: '4PetsGo Plus' };
export const CLUB_PRODUCT: Product = { id: 'fourpetsgo_owner_club', name: '4PetsGo Owner Club' };

/** What to do with the live price of a key: use it, or create the right one (pure, tested in prices_test.ts). */
export function priceAction(live: LivePrice | undefined, cents: number): 'use' | 'create' {
  return live && live.unit_amount === cents ? 'use' : 'create';
}

const find = async (key: string) =>
  (await v1<{ data: LivePrice[] }>('GET', '/v1/prices', { lookup_keys: [key], active: true, limit: 1 })).data[0];

async function ensureProduct(p: Product): Promise<string> {
  try {
    return (await v1<{ id: string }>('GET', `/v1/products/${p.id}`)).id;
  } catch (e) {
    if (!(e instanceof StripeError) || e.status !== 404) throw e;
    return (await v1<{ id: string }>('POST', '/v1/products', { id: p.id, name: p.name }, `product-${p.id}`)).id;
  }
}

export async function ensurePrice(spec: PriceSpec): Promise<LivePrice> {
  const live = await find(spec.key);
  if (live && priceAction(live, spec.cents) === 'use') return live;
  const product = live?.product ?? (await ensureProduct(spec.product));
  return v1<LivePrice>('POST', '/v1/prices', {
    product, unit_amount: spec.cents, currency: spec.currency, recurring: { interval: spec.interval },
    lookup_key: spec.key, transfer_lookup_key: true,
  }, `price-${spec.key}-${spec.cents}`);
}
