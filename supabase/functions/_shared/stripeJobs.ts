// Executes the money movements decided by the database (private.stripe_jobs): refunds to the Owner and transfers
// of the Sitter's share to their connected account. Idempotent: the Stripe idempotency key is the job id.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4';
import { StripeError, v1 } from './stripe.ts';

type Job = {
  id: number;
  mission_id: string;
  kind: 'transfer' | 'refund';
  amount_cents: number;
  reason: string;
  attempts: number;
  payment_intent_id: string | null;
  currency: string;
  account_id: string | null;
  transfers_enabled: boolean;
  /** The mission id, or « tip-<mission> » for a tip (its own group: a dispute on one never touches the other). */
  transfer_group: string;
};

type Charge = { id: string; balance_transaction?: { currency: string; exchange_rate: number | null } | null };

/** The transfer is made in the currency the payment settled in (a CHF payment may settle in EUR). */
export function transferAmount(amountCents: number, chargeCurrency: string, settlement?: { currency: string; exchange_rate: number | null } | null) {
  if (!settlement || settlement.currency.toUpperCase() === chargeCurrency.toUpperCase()) {
    return { amount: amountCents, currency: chargeCurrency.toLowerCase() };
  }
  return { amount: Math.floor(amountCents * (settlement.exchange_rate ?? 1)), currency: settlement.currency.toLowerCase() };
}

async function runOne(admin: SupabaseClient, job: Job): Promise<'done' | 'waiting' | 'failed'> {
  try {
    if (!job.payment_intent_id) throw new StripeError(400, 'NO_PAYMENT', 'No payment intent');
    if (job.kind === 'refund') {
      const refund = await v1<{ id: string }>('POST', '/v1/refunds', {
        payment_intent: job.payment_intent_id,
        amount: job.amount_cents,
        metadata: { mission_id: job.mission_id, reason: job.reason },
      }, `job-${job.id}`);
      await admin.rpc('stripe_job_done', { p_job: job.id, p_stripe_id: refund.id });
      return 'done';
    }
    // Transfer: wait (silently) for the Sitter to finish their Stripe set-up.
    if (!job.account_id || !job.transfers_enabled) {
      await admin.rpc('stripe_job_failed', { p_job: job.id, p_error: 'ACCOUNT_NOT_READY', p_retry: true });
      return 'waiting';
    }
    const pi = await v1<{ latest_charge: Charge | null }>('GET', `/v1/payment_intents/${job.payment_intent_id}`, {
      expand: ['latest_charge.balance_transaction'],
    });
    const charge = pi.latest_charge;
    if (!charge) throw new StripeError(400, 'NO_CHARGE', 'Payment has no charge');
    const { amount, currency } = transferAmount(job.amount_cents, job.currency, charge.balance_transaction);
    const transfer = await v1<{ id: string }>('POST', '/v1/transfers', {
      amount,
      currency,
      destination: job.account_id,
      source_transaction: charge.id,
      transfer_group: job.transfer_group,
      metadata: { mission_id: job.mission_id, reason: job.reason },
    }, `job-${job.id}`);
    await admin.rpc('stripe_job_done', { p_job: job.id, p_stripe_id: transfer.id });
    return 'done';
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    // Client errors that cannot heal (except balance or rate limits) stop the job for a human to look at.
    const permanent = e instanceof StripeError && e.status === 400 && !/balance|rate/i.test(message);
    await admin.rpc('stripe_job_failed', { p_job: job.id, p_error: message, p_retry: !permanent });
    console.error('stripe job failed', job.id, job.kind, message);
    return 'failed';
  }
}

/** Runs the due jobs (all of them, or one mission's). Returns a count per outcome. */
export async function runDueJobs(admin: SupabaseClient, missionId?: string) {
  const { data, error } = await admin.rpc('stripe_jobs_due', { p_mission: missionId ?? null, p_limit: 25 });
  if (error) throw error;
  const counts = { done: 0, waiting: 0, failed: 0 };
  for (const job of (data ?? []) as Job[]) counts[await runOne(admin, job)]++;
  return counts;
}
