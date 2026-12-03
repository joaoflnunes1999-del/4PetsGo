-- 4PetsGo Pro for Pet Sitters (founder's decision, 03/12/2026): a monthly (9.90) or yearly (79) subscription,
-- in EUR or CHF, bought on the web with Stripe (and later on the iPhone with Apple). Pro gives:
--  * a 1 % commission on every mission confirmed while Pro, whatever the level (levels stay the earned reputation);
--  * the full statistics (30 and 90 days, every detail, demand in the area); free Pet Sitters keep 7-day totals;
--  * a public Pro badge and a limited, labelled place at the top of searches (the app shows it as such).
-- The subscription itself is private (only its owner reads it, only the server writes it); the public profile only
-- carries `pro_until`, kept in sync by a trigger.

alter table public.pricing_config add column pro_commission numeric(5, 4) not null default 0.01;

create table public.sitter_subscriptions (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  source text not null check (source in ('stripe', 'apple')),
  plan text not null check (plan in ('monthly', 'yearly')),
  currency text check (currency in ('EUR', 'CHF')),
  -- Stripe / Apple status: active, trialing, past_due, canceled, unpaid, incomplete, incomplete_expired, expired
  status text not null,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  stripe_subscription_id text unique,
  apple_original_transaction_id text unique,
  -- "Pay the first month, the second is free" (founder's offer): applied once, after the first payment.
  second_month_offered boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.sitter_subscriptions enable row level security;
create policy sitter_subscriptions_read_own on public.sitter_subscriptions for select to authenticated
  using (profile_id = (select auth.uid()));
grant select on public.sitter_subscriptions to authenticated;
grant all on public.sitter_subscriptions to service_role;

-- The Stripe customer of each member (one per account, created at the first checkout). Server only: RLS on, no
-- policy and no grant for members; the Edge Functions reach it with the service role.
create table public.stripe_customers (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  customer_id text not null unique,
  created_at timestamptz not null default now()
);
alter table public.stripe_customers enable row level security;
revoke all on public.stripe_customers from anon, authenticated;
grant all on public.stripe_customers to service_role;

-- Public: until when the Pet Sitter is Pro (badge, place in searches). Written only by the server.
alter table public.sitter_profiles add column pro_until timestamptz;

create or replace function private.protect_sitter_server_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_server() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.paw_points := 0;
    new.completed_missions := 0;
    new.rating := null;
    new.review_count := 0;
    new.identity_verified := false;
    new.pro_until := null;
  else
    new.paw_points := old.paw_points;
    new.completed_missions := old.completed_missions;
    new.rating := old.rating;
    new.review_count := old.review_count;
    new.identity_verified := old.identity_verified;
    new.pro_until := old.pro_until;
  end if;
  return new;
end;
$$;

create or replace function private.is_pro(p_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.sitter_profiles s where s.id = p_profile and s.pro_until > now());
$$;

-- Active, trialing and past_due (Stripe retries for a few days) count; anything else ends Pro.
create or replace function private.sync_pro_until()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.sitter_subscriptions;
begin
  if tg_op = 'DELETE' then
    update public.sitter_profiles set pro_until = null where id = old.profile_id;
    return old;
  end if;
  v_row := new;
  update public.sitter_profiles
  set pro_until = case when v_row.status in ('active', 'trialing', 'past_due') then v_row.current_period_end end
  where id = v_row.profile_id;
  return new;
end;
$$;
create trigger z10_sync_pro_until after insert or update or delete on public.sitter_subscriptions
  for each row execute function private.sync_pro_until();

-- The commission of a mission is fixed when it is paid (confirmed): the level's rate, or the Pro rate if lower.
create or replace function private.sitter_commission_for(p_sitter uuid, p_cfg public.pricing_config)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select case when private.is_pro(p_sitter) then least(level_rate, p_cfg.pro_commission) else level_rate end
  from (select (p_cfg.sitter_commission ->> private.sitter_level(coalesce(
          (select paw_points from public.sitter_profiles where id = p_sitter), 0)))::numeric as level_rate) l;
$$;

create or replace function private.confirm_mission_core(p_mission_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_cfg public.pricing_config;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if v_m.status <> 'pending_payment' then raise exception 'INVALID_STATUS'; end if;
  select c.* into v_cfg from public.pricing_config c join public.booking_requests r on r.country = c.country where r.id = v_m.request_id;
  update public.missions set
    status = 'confirmed',
    confirmed_at = now(),
    owner_fee_cents = round(v_m.price_cents * v_cfg.owner_fee_rate),
    sitter_commission_rate = private.sitter_commission_for(v_m.sitter_id, v_cfg)
  where id = p_mission_id;
  insert into public.mission_codes (mission_id, dropoff_code) values (p_mission_id, private.random_code());
  insert into public.mission_events (mission_id, kind, actor_id, payload)
  values (p_mission_id, 'confirmed', v_m.owner_id, '{}');
end;
$$;

-- Written by the stripe-webhook / stripe-pro Edge Functions only (service role).
create or replace function public.pro_sync_subscription(
  p_profile uuid, p_source text, p_plan text, p_currency text, p_status text, p_period_end timestamptz,
  p_cancel_at_period_end boolean, p_stripe_subscription_id text default null, p_apple_original_transaction_id text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.is_server() then raise exception 'SERVER_ONLY'; end if;
  if not exists (select 1 from public.sitter_profiles where id = p_profile) then raise exception 'SITTERS_ONLY'; end if;
  insert into public.sitter_subscriptions as s (profile_id, source, plan, currency, status, current_period_end,
    cancel_at_period_end, stripe_subscription_id, apple_original_transaction_id, updated_at)
  values (p_profile, p_source, p_plan, p_currency, p_status, p_period_end, coalesce(p_cancel_at_period_end, false),
    p_stripe_subscription_id, p_apple_original_transaction_id, now())
  on conflict (profile_id) do update set
    source = excluded.source, plan = excluded.plan, currency = excluded.currency, status = excluded.status,
    current_period_end = excluded.current_period_end, cancel_at_period_end = excluded.cancel_at_period_end,
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, s.stripe_subscription_id),
    apple_original_transaction_id = coalesce(excluded.apple_original_transaction_id, s.apple_original_transaction_id),
    updated_at = now();
end;
$$;
revoke all on function public.pro_sync_subscription(uuid, text, text, text, text, timestamptz, boolean, text, text) from public, anon, authenticated;
grant execute on function public.pro_sync_subscription(uuid, text, text, text, text, timestamptz, boolean, text, text) to service_role;

-- Once only, after the first monthly payment: true the first time (the Edge Function then adds the free month).
create or replace function public.pro_claim_second_month(p_profile uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  if not private.is_server() then raise exception 'SERVER_ONLY'; end if;
  update public.sitter_subscriptions set second_month_offered = true
  where profile_id = p_profile and plan = 'monthly' and not second_month_offered;
  get diagnostics v_n = row_count;
  return v_n > 0;
end;
$$;
revoke all on function public.pro_claim_second_month(uuid) from public, anon, authenticated;
grant execute on function public.pro_claim_second_month(uuid) to service_role;

-- Statistics: unchanged numbers for Pro (plus the demand in the area), 7-day totals for free Pet Sitters.
create or replace function public.my_sitter_stats(p_days integer default 30)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_from timestamptz;
  v_prev timestamptz;
  v_lat double precision;
  v_lng double precision;
  v_out jsonb;
  v_pro boolean;
begin
  if v_me is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_days not in (7, 30, 90) then raise exception 'INVALID_PERIOD'; end if;
  -- Free Pet Sitters see their last 7 days in totals; Pro unlocks 30 and 90 days and every detail.
  v_pro := private.is_pro(v_me);
  if not v_pro and p_days <> 7 then raise exception 'PRO_REQUIRED'; end if;
  select s.lat, s.lng into v_lat, v_lng from public.sitter_profiles s where s.id = v_me;
  if not found then raise exception 'SITTERS_ONLY'; end if;
  v_from := now() - make_interval(days => p_days);
  v_prev := now() - make_interval(days => 2 * p_days);

  with threads as (
    select t.request_id, t.status, r.created_at,
      (select min(o.created_at) from public.offers o
        where o.request_id = t.request_id and o.sitter_id = v_me and o.by_party = 'sitter') as first_counter,
      case when r.locked_sitter_id = v_me then r.locked_at end as locked_at
    from public.negotiation_threads t
    join public.booking_requests r on r.id = t.request_id
    where t.sitter_id = v_me and r.created_at >= v_prev
  ),
  cur as (select * from threads where created_at >= v_from),
  answered as (
    select *, least(first_counter, locked_at) as first_answer from cur
    where first_counter is not null or locked_at is not null or status in ('agreed', 'declined')
  ),
  zone as (
    select m.price_cents::numeric / greatest(1, (m.end_date - m.start_date + 1))
             / greatest(1, (select count(*) from public.request_pets rp where rp.request_id = m.request_id)) as per_day,
           r.service, m.sitter_id
    from public.missions m
    join public.booking_requests r on r.id = m.request_id
    join public.sitter_profiles s on s.id = m.sitter_id
    where m.sitter_id <> v_me and m.status <> 'cancelled' and m.created_at >= now() - interval '180 days'
      and sqrt(power((s.lat - v_lat) * 111, 2) + power((s.lng - v_lng) * 111 * cos(radians(v_lat)), 2)) <= 25
  ),
  mine as (
    select m.price_cents::numeric / greatest(1, (m.end_date - m.start_date + 1))
             / greatest(1, (select count(*) from public.request_pets rp where rp.request_id = m.request_id)) as per_day,
           r.service, r.currency
    from public.missions m
    join public.booking_requests r on r.id = m.request_id
    where m.sitter_id = v_me and m.status <> 'cancelled' and m.created_at >= now() - interval '180 days'
  )
  select jsonb_build_object(
    'days', p_days,
    'impressions', (select count(*) from public.sitter_stat_events e
                     where e.sitter_id = v_me and e.kind = 'impression' and e.day >= v_from::date),
    'impressionsBefore', (select count(*) from public.sitter_stat_events e
                     where e.sitter_id = v_me and e.kind = 'impression' and e.day >= v_prev::date and e.day < v_from::date),
    'profileViews', (select count(*) from public.sitter_stat_events e
                     where e.sitter_id = v_me and e.kind = 'profile_view' and e.day >= v_from::date),
    'profileViewsBefore', (select count(*) from public.sitter_stat_events e
                     where e.sitter_id = v_me and e.kind = 'profile_view' and e.day >= v_prev::date and e.day < v_from::date),
    'requests', (select count(*) from cur),
    'requestsBefore', (select count(*) from threads where created_at < v_from),
    'answered', (select count(*) from answered),
    'medianAnswerMinutes', (select round(extract(epoch from percentile_cont(0.5) within group (order by first_answer - created_at)) / 60)
                            from answered where first_answer is not null),
    'agreed', (select count(*) from public.missions m where m.sitter_id = v_me and m.created_at >= v_from),
    'completed', (select count(*) from public.missions m where m.sitter_id = v_me and m.status = 'completed' and m.ended_at >= v_from),
    'cancelledByMe', (select count(*) from public.missions m where m.sitter_id = v_me and m.cancelled_by = 'sitter' and m.cancelled_at >= v_from),
    'earnings', coalesce((select jsonb_agg(jsonb_build_object('month', month, 'currency', currency, 'cents', cents) order by month)
                 from (select to_char(date_trunc('month', w.available_at), 'YYYY-MM') as month, w.currency, sum(w.amount_cents)::integer as cents
                       from public.wallet_entries w
                       where w.sitter_id = v_me and w.status in ('available', 'paid_out')
                         and w.available_at >= date_trunc('month', now()) - interval '5 months'
                       group by 1, 2) e), '[]'::jsonb),
    'prices', coalesce((select jsonb_agg(jsonb_build_object(
                  'service', p.service, 'currency', p.currency, 'mineCents', p.mine_cents,
                  'areaCents', (select case when count(*) >= 3 and count(distinct z.sitter_id) >= 2 then round(avg(z.per_day))::integer end
                                from zone z where z.service = p.service)))
                 from (select service, min(currency) as currency, round(avg(per_day))::integer as mine_cents from mine group by service) p), '[]'::jsonb),
    'ratings', (select jsonb_build_object(
                  'count', count(*),
                  'care', round(avg((rv.criteria ->> 'care')::numeric), 1),
                  'communication', round(avg((rv.criteria ->> 'communication')::numeric), 1),
                  'punctuality', round(avg((rv.criteria ->> 'punctuality')::numeric), 1),
                  'overall', round(avg((rv.criteria ->> 'overall')::numeric), 1))
                from public.reviews rv
                where rv.target_id = v_me and rv.author_role = 'owner' and private.review_is_published(rv.mission_id)),
    'clients', (select count(distinct m.owner_id) from public.missions m where m.sitter_id = v_me and m.status = 'completed'),
    'returningClients', (select count(*) from (select m.owner_id from public.missions m
                          where m.sitter_id = v_me and m.status = 'completed' group by m.owner_id having count(*) >= 2) x)
    ,'areaRequests', (select count(distinct t.request_id) from public.negotiation_threads t
                      join public.booking_requests r on r.id = t.request_id
                      join public.sitter_profiles s on s.id = t.sitter_id
                      where t.sitter_id <> v_me and r.created_at >= now() - interval '7 days'
                        and sqrt(power((s.lat - v_lat) * 111, 2) + power((s.lng - v_lng) * 111 * cos(radians(v_lat)), 2)) <= 25)
  ) into v_out;
  if not v_pro then
    v_out := jsonb_build_object('days', p_days, 'pro', false,
      'impressions', v_out -> 'impressions', 'profileViews', v_out -> 'profileViews',
      'requests', v_out -> 'requests', 'agreed', v_out -> 'agreed', 'completed', v_out -> 'completed');
  else
    v_out := v_out || jsonb_build_object('pro', true);
  end if;
  return v_out;
end;
$$;
revoke all on function public.my_sitter_stats(integer) from public, anon;
grant execute on function public.my_sitter_stats(integer) to authenticated;
