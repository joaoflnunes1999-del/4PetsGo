-- Owner Club (founder's decisions, 03/12/2026): a yearly subscription for Owners, 49.90 € or CHF 49.90, bought on
-- the web with Stripe (and later on the iPhone with Apple). The Club gives:
--  * 4PetsGo's service fee at 2 % instead of 5 % on every mission paid while a member (2 % still covers the card
--    processing, so no mission ever costs 4PetsGo money, even with a Pro Pet Sitter at 0 % commission);
--  * that fee refunded too when the Owner cancels (it is kept otherwise);
--  * priority: the member's requests come first in the Pet Sitter's list, with the crown (app side, public mark).
-- The subscription itself is private (only its owner reads it, only the server writes it); the public profile only
-- carries `club_until` (and `owner_club`, kept for older app versions), synced by a trigger.

alter table public.pricing_config add column club_owner_fee_rate numeric(5, 4) not null default 0.02;

alter table public.profiles add column club_until timestamptz;

-- The member's status at payment time: it decides the fee and its refund on cancellation.
alter table public.missions add column owner_club boolean not null default false;

create table public.owner_subscriptions (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  source text not null check (source in ('stripe', 'apple')),
  currency text check (currency in ('EUR', 'CHF')),
  -- Stripe / Apple status: active, trialing, past_due, canceled, unpaid, incomplete, incomplete_expired, expired
  status text not null,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  stripe_subscription_id text unique,
  apple_original_transaction_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.owner_subscriptions enable row level security;
create policy owner_subscriptions_read_own on public.owner_subscriptions for select to authenticated
  using (profile_id = (select auth.uid()));
grant select on public.owner_subscriptions to authenticated;
grant all on public.owner_subscriptions to service_role;

-- Owners may not grant themselves the Club; the role never changes.
create or replace function private.protect_profile_server_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_server() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.owner_club := false;
    new.club_until := null;
  else
    new.owner_club := old.owner_club;
    new.club_until := old.club_until;
    new.role := old.role;
  end if;
  return new;
end;
$$;

create or replace function private.is_club(p_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = p_profile and p.club_until > now() and p.deleted_at is null);
$$;

-- Active, trialing and past_due (Stripe retries for a few days) count; anything else ends the Club.
create or replace function private.sync_club_until()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_until timestamptz;
begin
  if tg_op = 'DELETE' then
    update public.profiles set club_until = null, owner_club = false where id = old.profile_id;
    return old;
  end if;
  v_until := case when new.status in ('active', 'trialing', 'past_due') then new.current_period_end end;
  update public.profiles set club_until = v_until, owner_club = coalesce(v_until > now(), false)
  where id = new.profile_id;
  return new;
end;
$$;
create trigger z10_sync_club_until after insert or update or delete on public.owner_subscriptions
  for each row execute function private.sync_club_until();

-- The Owner's service fee rate: the Club rate while a member, else the country's rate.
create or replace function private.owner_fee_rate_for(p_owner uuid, p_cfg public.pricing_config)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select case when private.is_club(p_owner) then least(p_cfg.owner_fee_rate, p_cfg.club_owner_fee_rate) else p_cfg.owner_fee_rate end;
$$;

-- What the Owner pays for a mission (server prices only). Service role, for `stripe-checkout`.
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
  v_fee integer;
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
  v_fee := round(v_m.price_cents * private.owner_fee_rate_for(p_owner, v_cfg))::integer;
  return query select
    v_m.price_cents, v_fee, v_m.price_cents + v_fee,
    v_r.currency, v_r.country, v_r.service::text, v_m.start_date, v_m.end_date,
    (select p.handle from public.profiles p where p.id = v_m.sitter_id),
    v_m.request_id;
end;
$$;

-- Confirmation: the fee is what the Owner actually paid (the quote of the Checkout), else today's rate.
create or replace function private.confirm_mission_core(p_mission_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_cfg public.pricing_config;
  v_paid integer;
  v_fee integer;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if v_m.status <> 'pending_payment' then raise exception 'INVALID_STATUS'; end if;
  select c.* into v_cfg from public.pricing_config c join public.booking_requests r on r.country = c.country where r.id = v_m.request_id;
  select p.amount_cents into v_paid from public.mission_payments p where p.mission_id = p_mission_id and p.status = 'paid';
  v_fee := coalesce(v_paid - v_m.price_cents, round(v_m.price_cents * private.owner_fee_rate_for(v_m.owner_id, v_cfg))::integer);
  update public.missions set
    status = 'confirmed',
    confirmed_at = now(),
    owner_fee_cents = v_fee,
    owner_club = v_fee < round(v_m.price_cents * v_cfg.owner_fee_rate),
    sitter_commission_rate = private.sitter_commission_for(v_m.sitter_id, v_cfg)
  where id = p_mission_id;
  insert into public.mission_codes (mission_id, dropoff_code) values (p_mission_id, private.random_code());
  insert into public.mission_events (mission_id, kind, actor_id, payload)
  values (p_mission_id, 'confirmed', v_m.owner_id, '{}');
end;
$$;

-- Cancellation before the drop-off: the Club's fee is refunded even when the Owner cancels.
create or replace function private.cancel_mission_as(p_mission_id uuid, p_by text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_rate numeric;
  v_hours numeric;
  v_retained integer := 0;
  v_currency text;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if v_m.status not in ('pending_payment', 'confirmed') then raise exception 'INVALID_STATUS'; end if;

  if v_m.status = 'confirmed' then
    v_hours := extract(epoch from (private.mission_start_at(v_m.start_date) - now())) / 3600;
    v_rate := case when p_by = 'sitter' then 1.0 else private.cancellation_refund_rate(v_hours) end;
    v_retained := v_m.price_cents - round(v_m.price_cents * v_rate);
    update public.missions set
      refund_cents = v_m.price_cents - v_retained,
      owner_fee_refund_cents = case when p_by = 'sitter' or v_m.owner_club then v_m.owner_fee_cents else 0 end,
      cancellation_fee_cents = v_retained,
      sitter_earned_cents = v_retained - round(v_retained * v_m.sitter_commission_rate)
    where id = p_mission_id;
    if v_retained > 0 then
      select r.currency into v_currency from public.booking_requests r where r.id = v_m.request_id;
      insert into public.wallet_entries (sitter_id, mission_id, amount_cents, currency, status, available_at)
      values (v_m.sitter_id, v_m.id, v_retained - round(v_retained * v_m.sitter_commission_rate), v_currency, 'available', now());
    end if;
  end if;

  update public.missions set status = 'cancelled', cancelled_by = p_by, cancelled_at = now(), cancel_reason = left(coalesce(p_reason, ''), 400)
  where id = p_mission_id;
  perform private.log_event(p_mission_id, 'cancelled', jsonb_build_object('by', p_by, 'cancellation_fee_cents', v_retained));
end;
$$;

-- Written by the stripe-webhook / stripe-club Edge Functions only (service role).
create or replace function public.club_sync_subscription(
  p_profile uuid, p_source text, p_currency text, p_status text, p_period_end timestamptz,
  p_cancel_at_period_end boolean, p_stripe_subscription_id text default null, p_apple_original_transaction_id text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.is_server() then raise exception 'SERVER_ONLY'; end if;
  if not exists (select 1 from public.profiles where id = p_profile and role = 'owner') then raise exception 'OWNERS_ONLY'; end if;
  insert into public.owner_subscriptions as s (profile_id, source, currency, status, current_period_end,
    cancel_at_period_end, stripe_subscription_id, apple_original_transaction_id, updated_at)
  values (p_profile, p_source, p_currency, p_status, p_period_end, coalesce(p_cancel_at_period_end, false),
    p_stripe_subscription_id, p_apple_original_transaction_id, now())
  on conflict (profile_id) do update set
    source = excluded.source, currency = excluded.currency, status = excluded.status,
    current_period_end = excluded.current_period_end, cancel_at_period_end = excluded.cancel_at_period_end,
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, s.stripe_subscription_id),
    apple_original_transaction_id = coalesce(excluded.apple_original_transaction_id, s.apple_original_transaction_id),
    updated_at = now();
end;
$$;
revoke all on function public.club_sync_subscription(uuid, text, text, text, timestamptz, boolean, text, text) from public, anon, authenticated;
grant execute on function public.club_sync_subscription(uuid, text, text, text, timestamptz, boolean, text, text) to service_role;
