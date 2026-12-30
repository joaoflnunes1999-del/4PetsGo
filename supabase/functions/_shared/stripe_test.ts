// deno test supabase/functions/_shared/stripe_test.ts
import { formEncode, payoutSetup, safeReturnUrl, verifySignature, withQuery } from './stripe.ts';
import { transferAmount } from './stripeJobs.ts';

function assertEquals(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} !== ${JSON.stringify(b)}`);
}

async function sign(payload: string, secret: string, t: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${payload}`));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.test('form encoding of nested params', () => {
  assertEquals(
    formEncode({ mode: 'payment', line_items: [{ quantity: 1, price_data: { unit_amount: 6000 } }], expand: ['a.b'], skip: undefined }),
    ['mode=payment', 'line_items%5B0%5D%5Bquantity%5D=1', 'line_items%5B0%5D%5Bprice_data%5D%5Bunit_amount%5D=6000', 'expand%5B0%5D=a.b'],
  );
});

Deno.test('webhook signature: valid, tampered, expired', async () => {
  const t = 1_800_000_000;
  const payload = '{"id":"evt_1"}';
  const header = `t=${t},v1=${await sign(payload, 'whsec_test', t)}`;
  assertEquals(await verifySignature(payload, header, 'whsec_test', t * 1000), true);
  assertEquals(await verifySignature(payload + ' ', header, 'whsec_test', t * 1000), false);
  assertEquals(await verifySignature(payload, header, 'whsec_other', t * 1000), false);
  assertEquals(await verifySignature(payload, header, 'whsec_test', (t + 301) * 1000), false);
  assertEquals(await verifySignature(payload, null, 'whsec_test', t * 1000), false);
});

Deno.test('return URLs: only the app', () => {
  assertEquals(safeReturnUrl('https://app.4petsgo.com/wallet'), 'https://4petsgo.com/');
  assertEquals(safeReturnUrl('fourpetsgo://request/ABC'), 'fourpetsgo://request/ABC');
  assertEquals(safeReturnUrl('https://evil.example/app.4petsgo.com/'), 'https://4petsgo.com/');
  assertEquals(safeReturnUrl('https://4petsgo.app/request/1'), 'https://4petsgo.com/');
  assertEquals(safeReturnUrl('https://4petsgo.com/request/1'), 'https://4petsgo.com/request/1');
  assertEquals(safeReturnUrl('https://4petsgo.app.evil.example/'), 'https://4petsgo.com/');
  assertEquals(safeReturnUrl('https://4petsgo.com/request/1'), 'https://4petsgo.com/request/1');
  assertEquals(safeReturnUrl('https://4petsgo.com.evil.example/'), 'https://4petsgo.com/');
  assertEquals(withQuery('https://4petsgo.com/wallet?x=1', { stripe: 'return' }), 'https://4petsgo.com/wallet?x=1&stripe=return');
});

Deno.test('transfer in the settlement currency', () => {
  assertEquals(transferAmount(1900, 'EUR', { currency: 'eur', exchange_rate: null }), { amount: 1900, currency: 'eur' });
  assertEquals(transferAmount(10000, 'CHF', { currency: 'eur', exchange_rate: 1.05 }), { amount: 10500, currency: 'eur' });
  assertEquals(transferAmount(1900, 'EUR', null), { amount: 1900, currency: 'eur' });
});

Deno.test('payouts account in the Pet Sitter’s own country, euros except Switzerland', () => {
  assertEquals(payoutSetup('FR'), { country: 'FR', currency: 'EUR' });
  assertEquals(payoutSetup('CH'), { country: 'CH', currency: 'CHF' });
  assertEquals(payoutSetup('pl'), { country: 'PL', currency: 'EUR' });
  assertEquals(payoutSetup('GB'), undefined);
  assertEquals(payoutSetup('NO'), undefined);
  assertEquals(payoutSetup('IS'), undefined);
  assertEquals(payoutSetup(null), undefined);
});
