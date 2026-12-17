import { assertEquals } from 'jsr:@std/assert@1';
import { clubLookupKey, clubSubscriptionState, invoiceSubscriptionId, proLookupKey, subscriptionState } from './pro.ts';

Deno.test('lookup keys per plan and country', () => {
  assertEquals(proLookupKey('monthly', 'FR'), 'pro_monthly_eur');
  assertEquals(proLookupKey('yearly', 'CH'), 'pro_yearly_chf');
});

Deno.test('subscription state, new API shape (period on the item)', () => {
  const s = subscriptionState({
    object: 'subscription', id: 'sub_1', status: 'active', currency: 'chf', cancel_at_period_end: true,
    metadata: { app: '4petsgo-pro', profile_id: 'p1' },
    items: { data: [{ current_period_end: 1767225600, price: { recurring: { interval: 'year' }, currency: 'chf' } }] },
  });
  assertEquals(s, { profileId: 'p1', plan: 'yearly', currency: 'CHF', status: 'active', periodEnd: '2026-01-01T00:00:00.000Z', cancelAtPeriodEnd: true, subscriptionId: 'sub_1' });
});

Deno.test('subscription state, old API shape and foreign subscriptions', () => {
  const s = subscriptionState({ object: 'subscription', id: 'sub_2', status: 'past_due', currency: 'eur', current_period_end: 1767225600,
    metadata: { app: '4petsgo-pro', profile_id: 'p2' }, items: { data: [{ plan: { interval: 'month' } }] } });
  assertEquals(s?.plan, 'monthly');
  assertEquals(s?.periodEnd, '2026-01-01T00:00:00.000Z');
  assertEquals(subscriptionState({ object: 'subscription', id: 'x', metadata: {} }), undefined);
});

Deno.test('subscription of an invoice', () => {
  assertEquals(invoiceSubscriptionId({ subscription: 'sub_a' }), 'sub_a');
  assertEquals(invoiceSubscriptionId({ parent: { subscription_details: { subscription: 'sub_b' } } }), 'sub_b');
  assertEquals(invoiceSubscriptionId({}), undefined);
});

Deno.test('Owner Club subscriptions are read apart from Pro ones', () => {
  const sub = {
    object: 'subscription', id: 'sub_c', status: 'active', currency: 'chf', cancel_at_period_end: false,
    metadata: { app: '4petsgo-club', profile_id: 'u1' },
    items: { data: [{ current_period_end: 1800000000, price: { recurring: { interval: 'year' } } }] },
  };
  const club = clubSubscriptionState(sub);
  if (!club || club.profileId !== 'u1' || club.currency !== 'CHF' || club.plan !== 'yearly') throw new Error(JSON.stringify(club));
  if (subscriptionState(sub)) throw new Error('a Club subscription is not Pro');
  if (clubLookupKey('yearly', 'CH') !== 'club_yearly_chf' || clubLookupKey('yearly', 'FR') !== 'club_yearly_eur') throw new Error('lookup key');
  if (clubLookupKey('monthly', 'CH') !== 'club_monthly_chf' || clubLookupKey('monthly', 'FR') !== 'club_monthly_eur') throw new Error('monthly key');
});
