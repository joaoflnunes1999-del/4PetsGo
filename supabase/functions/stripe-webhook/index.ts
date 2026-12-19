// Stripe → 4PetsGo events (signature checked with STRIPE_WEBHOOK_SECRET; no member JWT: verify_jwt is off).
//  * checkout.session.completed / async_payment_succeeded → the mission is paid: confirmed, and both parties get the
//    confirmation e-mail with the other's address (or refunded if too late)
//  * a tip's Checkout (metadata kind 'tip', 19/12/2026) → tip_mark_paid queues the transfer to the Sitter, run at once
//  * checkout.session.expired / async_payment_failed → the open payment (or tip) is forgotten
//  * charge.dispute.created → the Sitter's transfers for that payment (or tip) are reversed (4PetsGo owns the losses)
//  * account.updated → the connected account's state is refreshed
//  * customer.subscription.created / updated / deleted → 4PetsGo Pro (pro_sync_subscription) or Owner Club
//    (club_sync_subscription) state
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { json, secret } from '../_shared/guard.ts';
import { accountState, v1, v2, verifySignature } from '../_shared/stripe.ts';
import { runDueJobs } from '../_shared/stripeJobs.ts';
import { sendMissionConfirmation } from '../_shared/missionConfirmation.ts';
import { clubSubscriptionState, subscriptionState } from '../_shared/pro.ts';

type Session = {
  id: string; payment_status: string; payment_intent: string | null; amount_total: number; currency: string;
  metadata?: { mission_id?: string; kind?: string };
};

/** Reverses what is left of the transfers of one group (a mission, or « tip-<mission> »). */
async function reverseTransfers(group: string, eventId: string) {
  const transfers = await v1<{ data: { id: string; amount: number; amount_reversed: number }[] }>('GET', '/v1/transfers', {
    transfer_group: group, limit: 10,
  });
  for (const t of transfers.data) {
    const left = t.amount - t.amount_reversed;
    if (left > 0) await v1('POST', `/v1/transfers/${t.id}/reversals`, { amount: left, metadata: { reason: 'dispute' } }, `dispute-${eventId}-${t.id}`);
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { code: 'METHOD_NOT_ALLOWED' });
  const payload = await req.text();
  if (payload.length > 512_000) return json(413, { code: 'PAYLOAD_TOO_LARGE' });
  const ok = await verifySignature(payload, req.headers.get('Stripe-Signature'), secret('STRIPE_WEBHOOK_SECRET'));
  if (!ok) return json(400, { code: 'BAD_SIGNATURE' });

  const event = JSON.parse(payload) as { id: string; type: string; account?: string; data: { object: Record<string, any> } };
  const admin = createClient(secret('SUPABASE_URL'), secret('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const obj = event.data.object;

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const s = obj as Session;
        const missionId = s.metadata?.mission_id;
        if (s.payment_status !== 'paid' || !missionId || !s.payment_intent) break;
        if (s.metadata?.kind === 'tip') {
          const { error } = await admin.rpc('tip_mark_paid', {
            p_session: s.id, p_payment_intent: s.payment_intent, p_amount: s.amount_total, p_currency: s.currency,
          });
          if (error?.message.includes('UNKNOWN_PAYMENT') || error?.message.includes('AMOUNT_MISMATCH')) {
            await v1('POST', '/v1/refunds', { payment_intent: s.payment_intent, metadata: { mission_id: missionId, reason: 'unmatched_tip' } },
              `unmatched-${s.id}`);
            console.error('unmatched tip refunded', s.id, error.message);
            break;
          }
          if (error) throw error;
          await runDueJobs(admin, missionId);
          break;
        }
        const { data, error } = await admin.rpc('stripe_mark_paid', {
          p_mission_id: missionId, p_session: s.id, p_payment_intent: s.payment_intent,
          p_amount: s.amount_total, p_currency: s.currency,
        });
        if (error?.message.includes('UNKNOWN_PAYMENT') || error?.message.includes('AMOUNT_MISMATCH')) {
          // A payment 4PetsGo cannot match to the mission is never kept.
          await v1('POST', '/v1/refunds', { payment_intent: s.payment_intent, metadata: { mission_id: missionId, reason: 'unmatched' } },
            `unmatched-${s.id}`);
          console.error('unmatched payment refunded', s.id, error.message);
          break;
        }
        if (error) throw error;
        if (data === 'refund') await runDueJobs(admin, missionId);
        // Confirmed now (once per mission): both parties receive the e-mail with the other's address (09/12/2026).
        if (data === 'confirmed') await sendMissionConfirmation(admin, missionId);
        break;
      }
      case 'checkout.session.expired':
      case 'checkout.session.async_payment_failed': {
        const s = obj as Session;
        if (s.metadata?.kind === 'tip') await admin.rpc('tip_mark_expired', { p_session: s.id });
        else if (s.metadata?.mission_id) await admin.rpc('stripe_mark_expired', { p_mission_id: s.metadata.mission_id, p_session: s.id });
        break;
      }
      case 'charge.dispute.created': {
        // Disputes are debited from 4PetsGo; recover what was already sent to the Sitter.
        const paymentIntent = obj.payment_intent as string | null;
        if (!paymentIntent) break;
        const { data: tipMission } = await admin.rpc('tip_mark_reversed', { p_payment_intent: paymentIntent });
        if (tipMission) {
          await reverseTransfers(`tip-${tipMission}`, event.id);
          console.warn('dispute: tip transfer reversed', tipMission);
          break;
        }
        const { data: payment } = await admin.from('mission_payments').select('mission_id').eq('payment_intent_id', paymentIntent).maybeSingle();
        if (!payment) break;
        await reverseTransfers(payment.mission_id, event.id);
        console.warn('dispute: transfers reversed', payment.mission_id);
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const club = clubSubscriptionState(obj);
        if (club?.profileId) {
          const { error } = await admin.rpc('club_sync_subscription', {
            p_profile: club.profileId, p_source: 'stripe', p_plan: club.plan, p_currency: club.currency,
            p_status: event.type === 'customer.subscription.deleted' ? 'canceled' : club.status,
            p_period_end: club.periodEnd, p_cancel_at_period_end: club.cancelAtPeriodEnd, p_stripe_subscription_id: club.subscriptionId,
          });
          if (error && !error.message.includes('OWNERS_ONLY')) throw error;
          break;
        }
        const state = subscriptionState(obj);
        if (!state?.profileId) break; // not a 4PetsGo Pro subscription
        const { error } = await admin.rpc('pro_sync_subscription', {
          p_profile: state.profileId, p_source: 'stripe', p_plan: state.plan, p_currency: state.currency,
          p_status: event.type === 'customer.subscription.deleted' ? 'canceled' : state.status,
          p_period_end: state.periodEnd, p_cancel_at_period_end: state.cancelAtPeriodEnd, p_stripe_subscription_id: state.subscriptionId,
        });
        if (error && !error.message.includes('SITTERS_ONLY')) throw error;
        break;
      }
      case 'account.updated': {
        const accountId = (event.account ?? obj.id) as string;
        const { data: row } = await admin.from('stripe_accounts').select('profile_id').eq('account_id', accountId).maybeSingle();
        if (!row) break;
        const account = await v2<Record<string, unknown>>('GET', `/v2/core/accounts/${accountId}?include=configuration.recipient&include=requirements`);
        const state = accountState(account);
        await admin.from('stripe_accounts').update({ ...state, updated_at: new Date().toISOString() }).eq('profile_id', row.profile_id);
        if (state.transfers_enabled) await admin.rpc('stripe_account_ready', { p_profile: row.profile_id });
        break;
      }
    }
    return json(200, { received: true });
  } catch (e) {
    // 500 → Stripe retries the event later (handlers are idempotent).
    console.error('stripe-webhook', event.type, e);
    return json(500, { code: 'HANDLER_FAILED' });
  }
});
