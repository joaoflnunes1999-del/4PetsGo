-- 4PetsGo — Stripe jobs: transfers waiting for a Sitter's account restart as soon as it is ready, and a cron call
-- of the Edge Function `stripe-jobs` every 10 minutes (retries, delayed cancellation fees).

-- The Sitter's Stripe account can receive transfers: their waiting transfers run now, attempts reset.
create or replace function public.stripe_account_ready(p_profile uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update private.stripe_jobs j set attempts = 0, run_after = least(j.run_after, now()), last_error = null
  from public.missions m
  where m.id = j.mission_id and m.sitter_id = p_profile and j.kind = 'transfer' and j.status = 'pending'
    and j.last_error = 'ACCOUNT_NOT_READY';
$$;
revoke execute on function public.stripe_account_ready(uuid) from anon, authenticated, public;
grant execute on function public.stripe_account_ready(uuid) to service_role;

-- Cron (only where pg_net and Vault exist, i.e. on the Supabase project; skipped by the local tests).
-- The shared secret is generated inside the database and never leaves it: the function asks
-- public.stripe_cron_secret_ok() to compare.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net')
     and to_regclass('vault.secrets') is not null
     and exists (select 1 from pg_extension where extname = 'pg_cron') then
    create extension if not exists pg_net;
    if not exists (select 1 from vault.secrets where name = 'stripe_jobs_cron') then
      perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'stripe_jobs_cron', 'Header x-cron-secret of the stripe-jobs cron');
    end if;
    perform cron.schedule('stripe-jobs', '*/10 * * * *', $cron$
      select net.http_post(
        url := 'https://utrtyceyxghbrfiiprvp.supabase.co/functions/v1/stripe-jobs',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'stripe_jobs_cron')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 30000
      )
      where exists (select 1 from private.stripe_jobs where status = 'pending' and run_after <= now() and attempts < 20);
    $cron$);
  end if;
end;
$$;
