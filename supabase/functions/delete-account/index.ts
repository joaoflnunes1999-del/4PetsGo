// Deletes the member's sign-in (auth.users) once their account is closed (public.close_my_account: missions
// settled, money transferred, personal data deleted, records kept anonymous). Service role, server only.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import { json, secret } from '../_shared/guard.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json(405, { code: 'METHOD_NOT_ALLOWED' });
  const authorization = req.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return json(401, { code: 'UNAUTHENTICATED' });
  const url = secret('SUPABASE_URL');
  const asMember = createClient(url, secret('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await asMember.auth.getUser();
  if (error || !data.user) return json(401, { code: 'UNAUTHENTICATED' });

  const admin = createClient(url, secret('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: profile } = await admin.from('profiles').select('deleted_at').eq('id', data.user.id).maybeSingle();
  // Only a closed account (or one that never had a profile) loses its sign-in.
  if (profile && !profile.deleted_at) return json(409, { code: 'ACCOUNT_OPEN' });
  const { error: delError } = await admin.auth.admin.deleteUser(data.user.id);
  if (delError) {
    console.error('delete-account', delError.message);
    return json(500, { code: 'DELETE_FAILED' });
  }
  return json(200, { deleted: true });
});
