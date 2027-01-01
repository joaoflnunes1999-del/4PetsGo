// Erases the stories older than 24 h (founder's decision of 07/12/2026; Pet Sitters Pro only since 08/12/2026): their
// photo and thumbnail files in their bucket (`showcase`, or `pet-photos` for the Owners' older stories), then their
// rows (likes go with them). Also the professional documents to erase (legal review, block B2: 3 months after their
// end of validity, replaced by a validated one, 30 days after a refusal, back to « particulier » or account closed):
// files in `pro-documents`, then rows. And the support tickets' screenshots (90 days, or the account closed): files in
// `support-files`, then the ticket forgets the path (the ticket stays). Called every hour by pg_cron (header x-cron-secret, checked against Vault inside
// the database); nothing else can call it.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
function secret(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing secret ${name}`);
  return value;
}

Deno.serve(async (req) => {
  const cronSecret = req.headers.get('x-cron-secret');
  if (!cronSecret) return json(401, { code: 'UNAUTHENTICATED' });
  const admin = createClient(secret('SUPABASE_URL'), secret('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: ok } = await admin.rpc('stories_cron_secret_ok', { p_secret: cronSecret });
  if (ok !== true) return json(401, { code: 'UNAUTHENTICATED' });

  let purged = 0;
  // A few batches per call at most: the next hour picks up the rest.
  for (let round = 0; round < 5; round++) {
    const { data, error } = await admin.rpc('stories_to_purge', { p_limit: 200 });
    if (error) return json(500, { code: 'PURGE_FAILED', purged });
    const rows = (data ?? []) as { id: string; storage_path: string; thumb_path: string | null; bucket: string | null }[];
    if (!rows.length) break;
    for (const bucket of new Set(rows.map((r) => r.bucket ?? 'pet-photos'))) {
      if (bucket !== 'pet-photos' && bucket !== 'showcase') return json(500, { code: 'PURGE_FAILED', purged });
      const paths = rows.filter((r) => (r.bucket ?? 'pet-photos') === bucket).flatMap((r) => [r.storage_path, r.thumb_path ?? '']).filter(Boolean);
      const removed = await admin.storage.from(bucket).remove(paths);
      if (removed.error) return json(500, { code: 'PURGE_FAILED', purged });
    }
    const { data: n, error: delError } = await admin.rpc('stories_purged', { p_ids: rows.map((r) => r.id) });
    if (delError) return json(500, { code: 'PURGE_FAILED', purged });
    purged += (n as number) ?? 0;
  }
  let documents = 0;
  for (let round = 0; round < 5; round++) {
    const { data, error } = await admin.rpc('documents_to_purge', { p_limit: 200 });
    if (error) return json(500, { code: 'PURGE_FAILED', purged, documents });
    const rows = (data ?? []) as { id: string; storage_path: string }[];
    if (!rows.length) break;
    const removed = await admin.storage.from('pro-documents').remove(rows.map((r) => r.storage_path));
    if (removed.error) return json(500, { code: 'PURGE_FAILED', purged, documents });
    const { data: n, error: delError } = await admin.rpc('documents_purged', { p_ids: rows.map((r) => r.id) });
    if (delError) return json(500, { code: 'PURGE_FAILED', purged, documents });
    documents += (n as number) ?? 0;
  }
  let screenshots = 0;
  for (let round = 0; round < 5; round++) {
    const { data, error } = await admin.rpc('support_files_to_purge', { p_limit: 200 });
    if (error) return json(500, { code: 'PURGE_FAILED', purged, documents, screenshots });
    const rows = (data ?? []) as { id: string; storage_path: string }[];
    if (!rows.length) break;
    const removed = await admin.storage.from('support-files').remove(rows.map((r) => r.storage_path));
    if (removed.error) return json(500, { code: 'PURGE_FAILED', purged, documents, screenshots });
    const { data: n, error: doneError } = await admin.rpc('support_files_purged', { p_ids: rows.map((r) => r.id) });
    if (doneError) return json(500, { code: 'PURGE_FAILED', purged, documents, screenshots });
    screenshots += (n as number) ?? 0;
  }
  return json(200, { purged, documents, screenshots });
});
