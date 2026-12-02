// Runs the money movements the database queued (transfers to Sitters, refunds to Owners).
//  * every 10 minutes by pg_cron (header x-cron-secret, checked against Vault inside the database);
//  * right after the end-of-mission code or a cancellation, by a party of the mission: { missionId } (only that one).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { guard, json, readJson, secret } from '../_shared/guard.ts';
import { runDueJobs } from '../_shared/stripeJobs.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  const cronSecret = req.headers.get('x-cron-secret');
  if (cronSecret) {
    const admin = createClient(secret('SUPABASE_URL'), secret('SUPABASE_SERVICE_ROLE_KEY'), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: ok } = await admin.rpc('stripe_cron_secret_ok', { p_secret: cronSecret });
    if (ok !== true) return json(401, { code: 'UNAUTHENTICATED' });
    return json(200, await runDueJobs(admin));
  }

  const g = await guard(req, 'stripe');
  if (g instanceof Response) return g;
  const body = await readJson<{ missionId?: string }>(req, 1024);
  if (body instanceof Response) return body;
  if (!body.missionId || !UUID.test(body.missionId)) return json(400, { code: 'INVALID_MISSION' });
  const { data: mission } = await g.admin.from('missions').select('owner_id, sitter_id').eq('id', body.missionId).maybeSingle();
  if (!mission || ![mission.owner_id, mission.sitter_id].includes(g.user.id)) return json(403, { code: 'FORBIDDEN' });
  try {
    return json(200, await runDueJobs(g.admin, body.missionId));
  } catch (e) {
    console.error('stripe-jobs', e);
    return json(500, { code: 'JOBS_FAILED' });
  }
});
