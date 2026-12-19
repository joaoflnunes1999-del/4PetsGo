-- Tips at the end of a mission (founder's decisions of 19/12/2026): asked with the Owner's review, like Uber.
-- A separate Stripe payment, never mixed with the mission's money: 5 % + 0,25 (€ or CHF) of payment fees,
-- the rest to the Pet Sitter without commission; 2 to 100 (€ or CHF); once per mission, by the Owner, within
-- 14 days after the end. The webhook marks it paid and queues the transfer (private.stripe_jobs, reason 'tip').

-- 1. Settings (changeable without a new version of the app).
alter table public.pricing_config
  add column tip_fee_rate numeric(5, 4) not null default 0.05,
  add column tip_fee_fixed_cents integer not null default 25 check (tip_fee_fixed_cents >= 0),
  add column tip_min_cents integer not null default 200 check (tip_min_cents > 0),
  add column tip_max_cents integer not null default 10000 check (tip_max_cents > 0);

-- 2. One tip per mission.
create table public.mission_tips (
  mission_id uuid primary key references public.missions (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  sitter_id uuid not null references public.profiles (id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  fee_cents integer not null check (fee_cents >= 0),
  net_cents integer not null check (net_cents > 0),
  currency text not null check (currency in ('EUR', 'CHF')),
  -- open (Checkout created) → paid → transferred | reversed (dispute) ; open → expired
  status text not null default 'open' check (status in ('open', 'paid', 'transferred', 'reversed', 'expired')),
  checkout_session_id text unique,
  payment_intent_id text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  transferred_at timestamptz,
  updated_at timestamptz not null default now(),
  check (amount_cents = fee_cents + net_cents)
);
create index mission_tips_sitter_idx on public.mission_tips (sitter_id, status);
create index mission_tips_paid_idx on public.mission_tips (paid_at) where paid_at is not null;
alter table public.mission_tips enable row level security;
-- The Owner sees their tip (also while open); the Pet Sitter only once it is paid.
create policy mission_tips_read on public.mission_tips for select to authenticated
  using (owner_id = (select auth.uid()) or (sitter_id = (select auth.uid()) and status in ('paid', 'transferred', 'reversed')));
grant select on public.mission_tips to authenticated;
grant all on public.mission_tips to service_role;

-- 3. The transfer of a tip is a settlement job like the others.
alter table private.stripe_jobs drop constraint stripe_jobs_reason_check;
alter table private.stripe_jobs add constraint stripe_jobs_reason_check
  check (reason in ('completed', 'cancelled', 'waived', 'late_payment', 'tip'));

-- 4. Quote (service role, for `stripe-tip`): amounts from the server only.
create or replace function private.tip_fee_cents(p_amount integer, p_rate numeric, p_fixed integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select least(p_amount - 1, round(p_amount * p_rate)::integer + p_fixed);
$$;

create or replace function public.tip_quote(p_mission_id uuid, p_owner uuid, p_amount integer)
returns table (amount_cents integer, fee_cents integer, net_cents integer, currency text, sitter_id uuid, sitter_handle text, request_id text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_r public.booking_requests;
  v_cfg public.pricing_config;
  v_fee integer;
begin
  select * into v_m from public.missions where id = p_mission_id;
  if not found or v_m.owner_id is distinct from p_owner then raise exception 'FORBIDDEN'; end if;
  if v_m.status <> 'completed' then raise exception 'INVALID_STATUS'; end if;
  if v_m.ended_at is null or v_m.ended_at < now() - interval '14 days' then raise exception 'TIP_WINDOW_CLOSED'; end if;
  if not exists (select 1 from public.mission_payments p where p.mission_id = p_mission_id and p.status = 'paid') then
    raise exception 'NOT_PAID';
  end if;
  if exists (select 1 from public.mission_tips t where t.mission_id = p_mission_id and t.status <> 'open' and t.status <> 'expired') then
    raise exception 'TIP_ALREADY_SENT';
  end if;
  if exists (select 1 from public.profiles p where p.id = v_m.sitter_id and p.deleted_at is not null) then
    raise exception 'TIP_SITTER_GONE';
  end if;
  select * into v_r from public.booking_requests where id = v_m.request_id;
  select * into v_cfg from public.pricing_config c where c.country = v_r.country;
  if p_amount is null or p_amount < v_cfg.tip_min_cents or p_amount > v_cfg.tip_max_cents then
    raise exception 'TIP_AMOUNT_INVALID';
  end if;
  v_fee := private.tip_fee_cents(p_amount, v_cfg.tip_fee_rate, v_cfg.tip_fee_fixed_cents);
  return query select p_amount, v_fee, p_amount - v_fee, v_r.currency, v_m.sitter_id,
    (select p.handle from public.profiles p where p.id = v_m.sitter_id), v_m.request_id;
end;
$$;

-- The app shows the same limits and fees as the server (members, by the currency of their mission).
create or replace function public.tip_settings()
returns table (currency text, fee_rate numeric, fee_fixed_cents integer, min_cents integer, max_cents integer)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (c.currency) c.currency, c.tip_fee_rate, c.tip_fee_fixed_cents, c.tip_min_cents, c.tip_max_cents
  from public.pricing_config c
  where c.country in ('FR', 'CH')
  order by c.currency, c.country;
$$;
revoke execute on function public.tip_settings() from anon, public;
grant execute on function public.tip_settings() to authenticated;

-- 5. Webhook: tip paid. Returns 'paid' | 'already' | 'refund' (a second tip for the same mission is given back).
create or replace function public.tip_mark_paid(p_session text, p_payment_intent text, p_amount integer, p_currency text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_t public.mission_tips;
begin
  select * into v_t from public.mission_tips where checkout_session_id = p_session for update;
  if not found then raise exception 'UNKNOWN_PAYMENT'; end if;
  if v_t.status in ('paid', 'transferred', 'reversed') then return 'already'; end if;
  if p_amount <> v_t.amount_cents or upper(p_currency) <> v_t.currency then raise exception 'AMOUNT_MISMATCH'; end if;
  update public.mission_tips
    set status = 'paid', paid_at = now(), payment_intent_id = p_payment_intent, updated_at = now()
    where mission_id = v_t.mission_id;
  insert into private.stripe_jobs (mission_id, kind, amount_cents, reason)
    values (v_t.mission_id, 'transfer', v_t.net_cents, 'tip');
  perform private.log_event(v_t.mission_id, 'tip_paid',
    jsonb_build_object('amount_cents', v_t.amount_cents, 'net_cents', v_t.net_cents, 'fee_cents', v_t.fee_cents, 'currency', v_t.currency));
  return 'paid';
end;
$$;

create or replace function public.tip_mark_expired(p_session text)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.mission_tips set status = 'expired', updated_at = now() where checkout_session_id = p_session and status = 'open';
$$;

-- Dispute on a tip: its transfer is reversed (webhook), the tip is marked so.
create or replace function public.tip_mark_reversed(p_payment_intent text)
returns uuid
language sql
volatile
security definer
set search_path = ''
as $$
  update public.mission_tips set status = 'reversed', updated_at = now()
  where payment_intent_id = p_payment_intent and status in ('paid', 'transferred')
  returning mission_id;
$$;

-- 6. Settlement jobs: a tip uses its own payment and its own transfer group.
drop function public.stripe_jobs_due(uuid, integer);
create function public.stripe_jobs_due(p_mission uuid default null, p_limit integer default 25)
returns table (
  id bigint, mission_id uuid, kind text, amount_cents integer, reason text, attempts integer,
  payment_intent_id text, currency text, account_id text, transfers_enabled boolean, transfer_group text
)
language sql
volatile
security definer
set search_path = ''
as $$
  select j.id, j.mission_id, j.kind, j.amount_cents, j.reason, j.attempts,
    case when j.reason = 'tip' then t.payment_intent_id else p.payment_intent_id end,
    case when j.reason = 'tip' then t.currency else p.currency end,
    a.account_id, coalesce(a.transfers_enabled, false),
    case when j.reason = 'tip' then 'tip-' || j.mission_id::text else j.mission_id::text end
  from private.stripe_jobs j
  join public.mission_payments p on p.mission_id = j.mission_id
  join public.missions m on m.id = j.mission_id
  left join public.mission_tips t on t.mission_id = j.mission_id
  left join public.stripe_accounts a on a.profile_id = m.sitter_id
  where j.status = 'pending' and j.run_after <= now() and j.attempts < 20
    and (p_mission is null or j.mission_id = p_mission)
    and (j.reason <> 'tip' or t.status = 'paid')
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
  if v_j.reason = 'tip' then
    -- Never mixed with the mission's money (mission_payments, wallet_entries).
    update public.mission_tips set status = 'transferred', transferred_at = now(), updated_at = now()
      where mission_id = v_j.mission_id and status = 'paid';
  elsif v_j.kind = 'transfer' then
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

do $$
declare f text;
begin
  foreach f in array array[
    'public.tip_quote(uuid, uuid, integer)',
    'public.tip_mark_paid(text, text, integer, text)',
    'public.tip_mark_expired(text)',
    'public.tip_mark_reversed(text)',
    'public.stripe_jobs_due(uuid, integer)',
    'public.stripe_job_done(bigint, text)'
  ] loop
    execute format('revoke execute on function %s from anon, authenticated, public', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;
revoke all on function private.tip_fee_cents(integer, numeric, integer) from public, anon, authenticated;
