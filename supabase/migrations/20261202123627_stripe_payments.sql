-- 4PetsGo — Stripe Connect payments (founder's decision of 02/12/2026).
-- Separate charges and transfers: the Owner pays 4PetsGo (price + 5 % fee) when confirming the mission
-- (Stripe Checkout, Edge Function `stripe-checkout`); the money stays in the platform balance ("held") until the
-- Owner types the end-of-mission code; then the Sitter's share (price − commission of their level) is transferred
-- to their connected account (Accounts v2, Express dashboard, platform-owned fees and losses) and paid out to
-- their bank by Stripe. Refunds follow the cancellation rules already in the database.
--
-- Only the server touches Stripe: Edge Functions with the secret key call the service-role RPCs below.
-- Members only read their own rows (RLS).

-- ---------------------------------------------------------------------------
-- Settings: payments are switched on per project once the Stripe secrets are in place.
-- Off (default): `confirm_mission` works as before (tests, demo). On: only a paid Checkout confirms a mission.
-- ---------------------------------------------------------------------------
create table private.app_settings (
  key text primary key,
  value jsonb not null
);
insert into private.app_settings (key, value) values ('payments_required', 'false');

create or replace function private.payments_required()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select (value #>> '{}')::boolean from private.app_settings where key = 'payments_required'), false);
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- One Stripe connected account per Pet Sitter (state mirrored from Stripe by the Edge Functions).
create table public.stripe_accounts (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  account_id text not null unique,
  country text not null check (country in ('FR', 'CH')),
  currency text not null check (currency in ('EUR', 'CHF')),
  transfers_enabled boolean not null default false,
  payouts_enabled boolean not null default false,
  requirements_due integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.stripe_accounts enable row level security;
create policy stripe_accounts_own on public.stripe_accounts for select to authenticated
  using (profile_id = (select auth.uid()));
grant select on public.stripe_accounts to authenticated;
grant all on public.stripe_accounts to service_role;

-- The Owner's payment of a mission.
create table public.mission_payments (
  mission_id uuid primary key references public.missions (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  checkout_session_id text unique,
  payment_intent_id text unique,
  charge_id text,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null check (currency in ('EUR', 'CHF')),
  -- open (Checkout created) → paid | expired
  status text not null default 'open' check (status in ('open', 'paid', 'expired')),
  paid_at timestamptz,
  refunded_cents integer not null default 0 check (refunded_cents >= 0),
  transferred_cents integer not null default 0 check (transferred_cents >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.mission_payments enable row level security;
create policy mission_payments_owner on public.mission_payments for select to authenticated
  using (owner_id = (select auth.uid()));
grant select on public.mission_payments to authenticated;
grant all on public.mission_payments to service_role;

-- Money to move on Stripe (transfers to the Sitter, refunds to the Owner), written by the database itself when a
-- mission ends or is cancelled, executed by the Edge Function `stripe-jobs` (idempotency key = job id).
create table private.stripe_jobs (
  id bigint generated always as identity primary key,
  mission_id uuid not null references public.missions (id) on delete cascade,
  kind text not null check (kind in ('transfer', 'refund')),
  amount_cents integer not null check (amount_cents > 0),
  reason text not null check (reason in ('completed', 'cancelled', 'waived', 'late_payment')),
  run_after timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'done', 'failed', 'cancelled')),
  attempts integer not null default 0,
  last_error text,
  stripe_id text,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  unique (mission_id, kind, reason)
);
create index stripe_jobs_due_idx on private.stripe_jobs (run_after) where status = 'pending';

-- ---------------------------------------------------------------------------
-- Confirmation: the paid Checkout (webhook) confirms the mission; the Owner's button only without payments.
-- ---------------------------------------------------------------------------
create or replace function private.confirm_mission_core(p_mission_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_cfg public.pricing_config;
  v_points integer;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if v_m.status <> 'pending_payment' then raise exception 'INVALID_STATUS'; end if;
  select c.* into v_cfg from public.pricing_config c join public.booking_requests r on r.country = c.country where r.id = v_m.request_id;
  select paw_points into v_points from public.sitter_profiles where id = v_m.sitter_id;
  update public.missions set
    status = 'confirmed',
    confirmed_at = now(),
    owner_fee_cents = round(v_m.price_cents * v_cfg.owner_fee_rate),
    sitter_commission_rate = (v_cfg.sitter_commission ->> private.sitter_level(coalesce(v_points, 0)))::numeric
  where id = p_mission_id;
  insert into public.mission_codes (mission_id, dropoff_code) values (p_mission_id, private.random_code());
  insert into public.mission_events (mission_id, kind, actor_id, payload)
  values (p_mission_id, 'confirmed', v_m.owner_id, '{}');
end;
$$;

create or replace function public.confirm_mission(p_mission_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if not found or v_m.owner_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if v_m.status <> 'pending_payment' then raise exception 'INVALID_STATUS'; end if;
  -- With Stripe switched on, only the payment confirms the mission (stripe_mark_paid, from the webhook).
  if private.payments_required() then raise exception 'PAYMENT_REQUIRED'; end if;
  perform private.confirm_mission_core(p_mission_id);
end;
$$;

-- What the Owner pays for a mission (server prices only). Service role, for `stripe-checkout`.
-- Holding limit: a platform in France may hold funds 90 days; payment opens at most 85 days before the end.
create or replace function public.stripe_checkout_quote(p_mission_id uuid, p_owner uuid)
returns table (
  price_cents integer, owner_fee_cents integer, amount_cents integer, currency text, country text,
  service text, start_date date, end_date date, sitter_handle text, request_id text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_r public.booking_requests;
  v_cfg public.pricing_config;
begin
  select * into v_m from public.missions where id = p_mission_id;
  if not found or v_m.owner_id is distinct from p_owner then raise exception 'FORBIDDEN'; end if;
  if v_m.status <> 'pending_payment' then raise exception 'INVALID_STATUS'; end if;
  if exists (select 1 from public.mission_payments where mission_id = p_mission_id and status = 'paid') then
    raise exception 'ALREADY_PAID';
  end if;
  if v_m.end_date > current_date + 85 then raise exception 'PAYMENT_TOO_EARLY'; end if;
  select * into v_r from public.booking_requests where id = v_m.request_id;
  select * into v_cfg from public.pricing_config where pricing_config.country = v_r.country;
  return query select
    v_m.price_cents,
    round(v_m.price_cents * v_cfg.owner_fee_rate)::integer,
    (v_m.price_cents + round(v_m.price_cents * v_cfg.owner_fee_rate))::integer,
    v_r.currency, v_r.country, v_r.service::text, v_m.start_date, v_m.end_date,
    (select p.handle from public.profiles p where p.id = v_m.sitter_id),
    v_m.request_id;
end;
$$;

-- Webhook: Checkout paid. Confirms the mission; if it can no longer be confirmed (cancelled meanwhile), the
-- whole payment goes back to the Owner. Returns 'confirmed' | 'already' | 'refund'.
create or replace function public.stripe_mark_paid(
  p_mission_id uuid, p_session text, p_payment_intent text, p_amount integer, p_currency text
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_p public.mission_payments;
  v_m public.missions;
begin
  select * into v_p from public.mission_payments where mission_id = p_mission_id for update;
  if not found or v_p.checkout_session_id is distinct from p_session then raise exception 'UNKNOWN_PAYMENT'; end if;
  if v_p.status = 'paid' then return 'already'; end if;
  if p_amount <> v_p.amount_cents or upper(p_currency) <> v_p.currency then raise exception 'AMOUNT_MISMATCH'; end if;
  update public.mission_payments
    set status = 'paid', paid_at = now(), payment_intent_id = p_payment_intent, updated_at = now()
    where mission_id = p_mission_id;
  select * into v_m from public.missions where id = p_mission_id for update;
  if v_m.status = 'pending_payment' then
    perform private.confirm_mission_core(p_mission_id);
    return 'confirmed';
  end if;
  insert into private.stripe_jobs (mission_id, kind, amount_cents, reason)
  values (p_mission_id, 'refund', p_amount, 'late_payment') on conflict do nothing;
  return 'refund';
end;
$$;

-- ---------------------------------------------------------------------------
-- Settlement: the database decides the amounts (existing rules), Stripe only executes them.
-- ---------------------------------------------------------------------------
create or replace function private.queue_settlement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paid boolean;
  v_refund integer;
begin
  select exists (select 1 from public.mission_payments p where p.mission_id = new.id and p.status = 'paid') into v_paid;
  if not v_paid then return new; end if;

  if new.status in ('completed', 'cancelled') and old.status is distinct from new.status then
    v_refund := coalesce(new.refund_cents, 0) + coalesce(new.owner_fee_refund_cents, 0);
    if v_refund > 0 then
      insert into private.stripe_jobs (mission_id, kind, amount_cents, reason)
      values (new.id, 'refund', v_refund, new.status) on conflict do nothing;
    end if;
    if coalesce(new.sitter_earned_cents, 0) > 0 then
      insert into private.stripe_jobs (mission_id, kind, amount_cents, reason, run_after)
      values (new.id, 'transfer', new.sitter_earned_cents, new.status,
        -- A cancellation fee waits 48 h: the Sitter may still waive it (compassion).
        case when new.status = 'cancelled' then now() + interval '48 hours' else now() end)
      on conflict do nothing;
    end if;
  end if;

  -- The Sitter waived the cancellation fee: no transfer, the retained part goes back to the Owner.
  if new.cancellation_fee_waived and not old.cancellation_fee_waived then
    update private.stripe_jobs set status = 'cancelled'
      where mission_id = new.id and kind = 'transfer' and status = 'pending';
    if coalesce(old.cancellation_fee_cents, 0) > 0 then
      insert into private.stripe_jobs (mission_id, kind, amount_cents, reason)
      values (new.id, 'refund', old.cancellation_fee_cents, 'waived') on conflict do nothing;
    end if;
  end if;
  return new;
end;
$$;

create trigger z10_queue_settlement
  after update of status, cancellation_fee_waived on public.missions
  for each row execute function private.queue_settlement();

-- Jobs due now (service role, for `stripe-jobs`). p_mission narrows to one mission (run right after the code).
create or replace function public.stripe_jobs_due(p_mission uuid default null, p_limit integer default 25)
returns table (
  id bigint, mission_id uuid, kind text, amount_cents integer, reason text, attempts integer,
  payment_intent_id text, currency text, account_id text, transfers_enabled boolean
)
language sql
volatile
security definer
set search_path = ''
as $$
  select j.id, j.mission_id, j.kind, j.amount_cents, j.reason, j.attempts,
    p.payment_intent_id, p.currency, a.account_id, coalesce(a.transfers_enabled, false)
  from private.stripe_jobs j
  join public.mission_payments p on p.mission_id = j.mission_id
  join public.missions m on m.id = j.mission_id
  left join public.stripe_accounts a on a.profile_id = m.sitter_id
  where j.status = 'pending' and j.run_after <= now() and j.attempts < 20
    and (p_mission is null or j.mission_id = p_mission)
  order by j.id
  limit least(greatest(p_limit, 1), 100);
$$;

create or replace function public.stripe_job_done(p_job bigint, p_stripe_id text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_j private.stripe_jobs;
begin
  update private.stripe_jobs set status = 'done', stripe_id = p_stripe_id, done_at = now(), last_error = null
    where id = p_job and status = 'pending' returning * into v_j;
  if not found then return; end if;
  if v_j.kind = 'transfer' then
    update public.mission_payments set transferred_cents = transferred_cents + v_j.amount_cents, updated_at = now()
      where mission_id = v_j.mission_id;
    -- The money has left 4PetsGo for the Sitter's account: Stripe pays it out to their bank.
    update public.wallet_entries set status = 'paid_out' where mission_id = v_j.mission_id and status = 'available';
  else
    update public.mission_payments set refunded_cents = refunded_cents + v_j.amount_cents, updated_at = now()
      where mission_id = v_j.mission_id;
  end if;
end;
$$;

-- A failed attempt is retried later (backoff); a transfer waits silently for the Sitter's Stripe account.
create or replace function public.stripe_job_failed(p_job bigint, p_error text, p_retry boolean default true)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update private.stripe_jobs set
    attempts = attempts + 1,
    last_error = left(coalesce(p_error, ''), 500),
    status = case when p_retry then 'pending' else 'failed' end,
    run_after = now() + least(interval '6 hours', interval '5 minutes' * power(2, least(attempts, 6)))
  where id = p_job and status = 'pending';
$$;

-- Checkout expired or abandoned: forget it (the Owner can pay again).
create or replace function public.stripe_mark_expired(p_mission_id uuid, p_session text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.mission_payments set status = 'expired', updated_at = now()
  where mission_id = p_mission_id and checkout_session_id = p_session and status = 'open';
$$;

-- Shared secret of the cron call (kept in Vault on the project; compared here so it never leaves the database).
create or replace function public.stripe_cron_secret_ok(p_secret text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_ok boolean := false;
begin
  if to_regclass('vault.decrypted_secrets') is not null and coalesce(p_secret, '') <> '' then
    execute 'select exists (select 1 from vault.decrypted_secrets where name = $1 and decrypted_secret = $2)'
      into v_ok using 'stripe_jobs_cron', p_secret;
  end if;
  return v_ok;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.stripe_checkout_quote(uuid, uuid)',
    'public.stripe_mark_paid(uuid, text, text, integer, text)',
    'public.stripe_jobs_due(uuid, integer)',
    'public.stripe_job_done(bigint, text)',
    'public.stripe_job_failed(bigint, text, boolean)',
    'public.stripe_mark_expired(uuid, text)',
    'public.stripe_cron_secret_ok(text)'
  ] loop
    execute format('revoke execute on function %s from anon, authenticated, public', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;

-- Realtime: the Owner's screen learns that the payment went through.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.mission_payments, public.stripe_accounts;
  end if;
end;
$$;
