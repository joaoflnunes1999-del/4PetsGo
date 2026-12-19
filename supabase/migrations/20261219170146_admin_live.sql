-- Admin reorganized (founder's approval of 19/12/2026): six tabs with sub-tabs, numbers that update by themselves,
-- new members and pets (deletions included), Pro and Club subscriptions per day, month and year (monthly / annual,
-- cancellations, monthly revenue), marketing indicators and tips kept apart from mission money.
--
-- Live without polling: every event that changes a number writes one line in public.admin_pulses (only the admin
-- reads it, it is in the Realtime publication); the admin screen reloads its numbers when a line arrives. The lines
-- also give the history of what the other tables forget (a deleted pet, a subscription that ended).

-- ---- What the subscriptions need ----------------------------------------------------------------------------
-- The Club plan (monthly since 17/12/2026); older rows: a period of more than two months means annual.
alter table public.owner_subscriptions add column plan text check (plan in ('monthly', 'yearly'));
update public.owner_subscriptions set plan = case
  when current_period_end is not null and current_period_end - updated_at > interval '62 days' then 'yearly' else 'monthly' end;
alter table public.owner_subscriptions alter column plan set not null;
-- When a Pro subscription started (rows before today: their last change).
alter table public.sitter_subscriptions add column created_at timestamptz;
update public.sitter_subscriptions set created_at = updated_at;
alter table public.sitter_subscriptions alter column created_at set not null, alter column created_at set default now();

drop function public.club_sync_subscription(uuid, text, text, text, timestamptz, boolean, text, text);
create function public.club_sync_subscription(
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
  if not exists (select 1 from public.profiles where id = p_profile and role = 'owner') then raise exception 'OWNERS_ONLY'; end if;
  insert into public.owner_subscriptions as s (profile_id, source, plan, currency, status, current_period_end,
    cancel_at_period_end, stripe_subscription_id, apple_original_transaction_id, updated_at)
  values (p_profile, p_source, coalesce(p_plan, 'yearly'), p_currency, p_status, p_period_end, coalesce(p_cancel_at_period_end, false),
    p_stripe_subscription_id, p_apple_original_transaction_id, now())
  on conflict (profile_id) do update set
    source = excluded.source, plan = excluded.plan, currency = excluded.currency, status = excluded.status,
    current_period_end = excluded.current_period_end, cancel_at_period_end = excluded.cancel_at_period_end,
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, s.stripe_subscription_id),
    apple_original_transaction_id = coalesce(excluded.apple_original_transaction_id, s.apple_original_transaction_id),
    -- A new subscription after an ended one starts again.
    created_at = case when s.status in ('active', 'trialing', 'past_due') then s.created_at else now() end,
    updated_at = now();
end;
$$;
revoke all on function public.club_sync_subscription(uuid, text, text, text, text, timestamptz, boolean, text, text) from public, anon, authenticated;
grant execute on function public.club_sync_subscription(uuid, text, text, text, text, timestamptz, boolean, text, text) to service_role;

-- ---- The pulses -----------------------------------------------------------------------------------------------
create table public.admin_pulses (
  id bigint generated always as identity primary key,
  -- owner_joined | sitter_joined | account_deleted | pet_added | pet_removed | request_sent | mission_paid
  -- | mission_completed | mission_cancelled | pro_started | pro_ended | club_started | club_ended | tip_paid
  kind text not null,
  -- species for a pet, plan (monthly | yearly | gift) for a subscription, role for a deleted account, currency for a tip
  detail text,
  country text,
  -- No foreign key: a pet removed while its Owner's row goes away still leaves its line.
  member_id uuid,
  at timestamptz not null default now()
);
create index admin_pulses_at on public.admin_pulses (at desc);
create index admin_pulses_kind_at on public.admin_pulses (kind, at);
alter table public.admin_pulses enable row level security;

-- Admin with the second factor (the policy runs as the member: this wrapper reads private.admins for it).
create or replace function private.admin_reader()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin((select auth.uid())) and private.session_aal() = 'aal2';
$$;
revoke all on function private.admin_reader() from public, anon;
grant execute on function private.admin_reader() to authenticated;
create policy admin_pulses_admin_read on public.admin_pulses for select to authenticated using ((select private.admin_reader()));
revoke all on public.admin_pulses from anon, authenticated;
grant select on public.admin_pulses to authenticated;
grant all on public.admin_pulses to service_role;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.admin_pulses;
  end if;
end $$;

create or replace function private.admin_pulse(p_kind text, p_detail text, p_member uuid, p_country text default null)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.admin_pulses (kind, detail, country, member_id)
  values (p_kind, p_detail,
    coalesce(p_country, (select country from public.profiles where id = p_member)),
    p_member);
$$;
revoke all on function private.admin_pulse(text, text, uuid, text) from public, anon, authenticated;

create or replace function private.pulse_profiles()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.admin_pulse(new.role || '_joined', null, new.id, new.country);
  elsif new.deleted_at is not null and old.deleted_at is null then
    perform private.admin_pulse('account_deleted', new.role, new.id, new.country);
  end if;
  return null;
end;
$$;
create trigger z90_admin_pulse after insert or update of deleted_at on public.profiles
  for each row execute function private.pulse_profiles();

create or replace function private.pulse_pets()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then perform private.admin_pulse('pet_added', new.species, new.owner_id);
  else perform private.admin_pulse('pet_removed', old.species, old.owner_id);
  end if;
  return null;
end;
$$;
create trigger z90_admin_pulse after insert or delete on public.pets
  for each row execute function private.pulse_pets();

create or replace function private.pulse_requests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.admin_pulse('request_sent', new.service, new.owner_id, new.country);
  return null;
end;
$$;
create trigger z90_admin_pulse after insert on public.booking_requests
  for each row execute function private.pulse_requests();

create or replace function private.pulse_missions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_country text := (select country from public.booking_requests where id = new.request_id);
begin
  if new.confirmed_at is not null and old.confirmed_at is null then
    perform private.admin_pulse('mission_paid', null, new.owner_id, v_country);
  end if;
  if new.status is distinct from old.status and new.status in ('completed', 'cancelled') then
    perform private.admin_pulse('mission_' || new.status, new.cancelled_by, new.owner_id, v_country);
  end if;
  return null;
end;
$$;
create trigger z90_admin_pulse after update of status, confirmed_at on public.missions
  for each row execute function private.pulse_missions();

-- A subscription starts when it becomes active, ends when it stops being active.
create or replace function private.pulse_subscriptions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text := case tg_table_name when 'sitter_subscriptions' then 'pro' else 'club' end;
  v_live boolean := new.status in ('active', 'trialing', 'past_due');
  v_was boolean := tg_op = 'UPDATE' and old.status in ('active', 'trialing', 'past_due');
begin
  if v_live and not v_was then perform private.admin_pulse(v_kind || '_started', new.plan, new.profile_id);
  elsif v_was and not v_live then perform private.admin_pulse(v_kind || '_ended', new.plan, new.profile_id);
  end if;
  return null;
end;
$$;
create trigger z90_admin_pulse after insert or update of status on public.sitter_subscriptions
  for each row execute function private.pulse_subscriptions();
create trigger z90_admin_pulse after insert or update of status on public.owner_subscriptions
  for each row execute function private.pulse_subscriptions();

create or replace function private.pulse_gifts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then perform private.admin_pulse(new.kind || '_started', 'gift', new.member_id);
  elsif new.revoked_at is not null and old.revoked_at is null then perform private.admin_pulse(new.kind || '_ended', 'gift', new.member_id);
  end if;
  return null;
end;
$$;
create trigger z90_admin_pulse after insert or update of revoked_at on private.membership_gifts
  for each row execute function private.pulse_gifts();

create or replace function private.pulse_tips()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    perform private.admin_pulse('tip_paid', new.currency, new.owner_id,
      (select r.country from public.missions m join public.booking_requests r on r.id = m.request_id where m.id = new.mission_id));
  end if;
  return null;
end;
$$;
create trigger z90_admin_pulse after update of status on public.mission_tips
  for each row execute function private.pulse_tips();

-- History so far: members, deleted accounts, pets and subscriptions that exist today.
insert into public.admin_pulses (kind, detail, country, member_id, at)
select role || '_joined', null, country, id, created_at from public.profiles
union all
select 'account_deleted', role, country, id, deleted_at from public.profiles where deleted_at is not null
union all
select 'pet_added', pe.species, p.country, p.id, pe.created_at from public.pets pe join public.profiles p on p.id = pe.owner_id
union all
select 'pro_started', s.plan, p.country, p.id, s.created_at from public.sitter_subscriptions s join public.profiles p on p.id = s.profile_id
union all
select 'club_started', s.plan, p.country, p.id, s.created_at from public.owner_subscriptions s join public.profiles p on p.id = s.profile_id
union all
select g.kind || '_started', 'gift', p.country, p.id, g.created_at from private.membership_gifts g join public.profiles p on p.id = g.member_id;

-- ---- Growth: members, pets and subscriptions per day, month or year -----------------------------------------
-- p_unit: day (the last 30 days), month (the last 12 months), year (the last 5 years).
create or replace function public.admin_growth(p_unit text default 'month', p_country text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_unit text := case when p_unit in ('day', 'month', 'year') then p_unit else 'month' end;
  v_count integer := case v_unit when 'day' then 30 when 'month' then 12 else 5 end;
  v_step interval := case v_unit when 'day' then interval '1 day' when 'month' then interval '1 month' else interval '1 year' end;
  v_last timestamptz := date_trunc(v_unit, now());
  v_first timestamptz := date_trunc(v_unit, now()) - (v_count - 1) * case v_unit when 'day' then interval '1 day' when 'month' then interval '1 month' else interval '1 year' end;
  v_out jsonb;
begin
  perform private.admin_guard();
  with
  buckets as (select generate_series(v_first, v_last, v_step) as b),
  pul as (
    select date_trunc(v_unit, at) as b, kind, detail from public.admin_pulses
    where at >= v_first and (p_country is null or country = p_country)
  ),
  prof as (select * from public.profiles where deleted_at is null and (p_country is null or country = p_country)),
  live_pro as (
    select ss.plan from public.sitter_subscriptions ss join prof on prof.id = ss.profile_id
    where ss.status in ('active', 'trialing', 'past_due')
  ),
  live_club as (
    select os.plan from public.owner_subscriptions os join prof on prof.id = os.profile_id
    where os.status in ('active', 'trialing', 'past_due')
  )
  select jsonb_build_object(
    'unit', v_unit,
    'points', (select jsonb_agg(jsonb_build_object(
      'at', to_char(bu.b, case v_unit when 'day' then 'YYYY-MM-DD' when 'month' then 'YYYY-MM' else 'YYYY' end),
      'owners', (select count(*) from pul where pul.b = bu.b and kind = 'owner_joined'),
      'sitters', (select count(*) from pul where pul.b = bu.b and kind = 'sitter_joined'),
      'deleted', (select count(*) from pul where pul.b = bu.b and kind = 'account_deleted'),
      'pets_added', (select count(*) from pul where pul.b = bu.b and kind = 'pet_added'),
      'pets_removed', (select count(*) from pul where pul.b = bu.b and kind = 'pet_removed'),
      'pro_monthly', (select count(*) from pul where pul.b = bu.b and kind = 'pro_started' and detail = 'monthly'),
      'pro_yearly', (select count(*) from pul where pul.b = bu.b and kind = 'pro_started' and detail = 'yearly'),
      'pro_gift', (select count(*) from pul where pul.b = bu.b and kind = 'pro_started' and detail = 'gift'),
      'club_monthly', (select count(*) from pul where pul.b = bu.b and kind = 'club_started' and detail = 'monthly'),
      'club_yearly', (select count(*) from pul where pul.b = bu.b and kind = 'club_started' and detail = 'yearly'),
      'club_gift', (select count(*) from pul where pul.b = bu.b and kind = 'club_started' and detail = 'gift'),
      'pro_ended', (select count(*) from pul where pul.b = bu.b and kind = 'pro_ended' and detail <> 'gift'),
      'club_ended', (select count(*) from pul where pul.b = bu.b and kind = 'club_ended' and detail <> 'gift')
    ) order by bu.b) from buckets bu),
    'species_added', (select coalesce(jsonb_object_agg(detail, n), '{}'::jsonb) from (
      select detail, count(*) as n from pul where kind = 'pet_added' group by detail) x),
    'species_removed', (select coalesce(jsonb_object_agg(detail, n), '{}'::jsonb) from (
      select detail, count(*) as n from pul where kind = 'pet_removed' group by detail) x),
    'totals', jsonb_build_object(
      'owners', (select count(*) from prof where role = 'owner'),
      'sitters', (select count(*) from prof where role = 'sitter'),
      'pets', (select count(*) from public.pets pe join prof on prof.id = pe.owner_id),
      'species', (select coalesce(jsonb_object_agg(species, n), '{}'::jsonb) from (
        select pe.species, count(*) as n from public.pets pe join prof on prof.id = pe.owner_id group by pe.species) x),
      'club', (select count(*) from prof where role = 'owner' and club_until > now()),
      'club_monthly', (select count(*) from live_club where plan = 'monthly'),
      'club_yearly', (select count(*) from live_club where plan = 'yearly'),
      'club_ending', (select count(*) from public.owner_subscriptions os join prof on prof.id = os.profile_id
                      where os.cancel_at_period_end and os.status = 'active'),
      'pro', (select count(*) from public.sitter_profiles sp join prof on prof.id = sp.id where sp.pro_until > now()),
      'pro_monthly', (select count(*) from live_pro where plan = 'monthly'),
      'pro_yearly', (select count(*) from live_pro where plan = 'yearly'),
      'pro_ending', (select count(*) from public.sitter_subscriptions ss join prof on prof.id = ss.profile_id
                     where ss.cancel_at_period_end and ss.status = 'active'),
      -- Monthly revenue of the paid subscriptions, from the list prices (Stripe has the exact amounts; a gift pays nothing).
      'mrr_cents', (select count(*) from live_club where plan = 'monthly') * 990 + (select count(*) from live_club where plan = 'yearly') * 4990 / 12
                   + (select count(*) from live_pro where plan = 'monthly') * 990 + (select count(*) from live_pro where plan = 'yearly') * 4990 / 12,
      -- Cancellations of the last 30 days, against the subscriptions alive 30 days ago.
      'ended_30d', (select count(*) from public.admin_pulses where kind in ('pro_ended', 'club_ended') and detail <> 'gift'
                    and at >= now() - interval '30 days' and (p_country is null or country = p_country)),
      'started_30d', (select count(*) from public.admin_pulses where kind in ('pro_started', 'club_started') and detail <> 'gift'
                      and at >= now() - interval '30 days' and (p_country is null or country = p_country)),
      'paid_live', (select count(*) from live_club) + (select count(*) from live_pro))
  ) into v_out;
  return v_out;
end;
$$;
revoke all on function public.admin_growth(text, text) from public, anon;
grant execute on function public.admin_growth(text, text) to authenticated;

-- The last events, for « En direct » and « Derniers abonnements »: the kind, the member's public @ and city.
create or replace function public.admin_recent(p_kinds text[] default null, p_limit integer default 20)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.admin_guard();
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', x.id, 'kind', x.kind, 'detail', x.detail, 'country', x.country, 'at', x.at,
      'handle', x.handle, 'city', x.city_id) order by x.at desc), '[]'::jsonb)
    from (
      select a.id, a.kind, a.detail, a.country, a.at, p.handle, p.city_id
      from public.admin_pulses a left join public.profiles p on p.id = a.member_id and p.deleted_at is null
      where p_kinds is null or a.kind = any (p_kinds)
      order by a.at desc
      limit least(greatest(coalesce(p_limit, 20), 1), 100)) x);
end;
$$;
revoke all on function public.admin_recent(text[], integer) from public, anon;
grant execute on function public.admin_recent(text[], integer) to authenticated;

-- ---- Marketing -----------------------------------------------------------------------------------------------
create or replace function public.admin_marketing(p_days integer default 30, p_country text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_from timestamptz := case when p_days is null then '-infinity'::timestamptz else now() - make_interval(days => greatest(p_days, 1)) end;
  v_out jsonb;
begin
  perform private.admin_guard();
  with
  prof as (select * from public.profiles where deleted_at is null and (p_country is null or country = p_country)),
  fresh as (select * from prof where created_at >= v_from),
  paid as (
    select m.*, r.currency, op.city_id
    from public.missions m join public.booking_requests r on r.id = m.request_id
    join public.profiles op on op.id = r.owner_id
    where m.confirmed_at is not null and m.confirmed_at >= v_from and (p_country is null or r.country = p_country)
  )
  select jsonb_build_object(
    -- How new members signed up.
    'providers', (select coalesce(jsonb_object_agg(provider, n), '{}'::jsonb) from (
      select coalesce(u.raw_app_meta_data ->> 'provider', 'email') as provider, count(*) as n
      from fresh f join auth.users u on u.id = f.id group by 1) x),
    'languages', (select coalesce(jsonb_object_agg(lang, n), '{}'::jsonb) from (
      select coalesce(language, 'fr') as lang, count(*) as n from fresh group by 1) x),
    -- New Owners who added a pet within 7 days, sent a request within 30 days.
    'activation', jsonb_build_object(
      'owners', (select count(*) from fresh where role = 'owner'),
      'pet_7d', (select count(*) from fresh f where role = 'owner' and exists (
        select 1 from public.pets pe where pe.owner_id = f.id and pe.created_at < f.created_at + interval '7 days')),
      'request_30d', (select count(*) from fresh f where role = 'owner' and exists (
        select 1 from public.booking_requests r where r.owner_id = f.id and r.created_at < f.created_at + interval '30 days')),
      'sitters', (select count(*) from fresh where role = 'sitter'),
      'sitter_published', (select count(*) from fresh f where role = 'sitter' and exists (
        select 1 from public.sitter_services ss where ss.sitter_id = f.id))),
    -- Average basket: what an Owner pays for a mission (service + fees), per currency.
    'basket', (select coalesce(jsonb_object_agg(currency, jsonb_build_object('missions', n, 'avg_cents', avg_cents)), '{}'::jsonb) from (
      select currency, count(*) as n, round(avg(price_cents + owner_fee_cents)) as avg_cents from paid group by currency) x),
    -- Daily active members against monthly active ones (stickiness).
    'stickiness', jsonb_build_object(
      'dau', (select round(avg(n), 1) from (
        select count(*) as n from private.activity_days a join prof on prof.id = a.user_id
        where a.day > current_date - 30 group by a.day) x),
      'mau', (select count(distinct a.user_id) from private.activity_days a join prof on prof.id = a.user_id where a.day > current_date - 30)),
    'club_share', jsonb_build_object(
      'owners', (select count(*) from prof where role = 'owner'),
      'club', (select count(*) from prof where role = 'owner' and club_until > now())),
    'pro_share', jsonb_build_object(
      'sitters', (select count(*) from prof where role = 'sitter'),
      'pro', (select count(*) from public.sitter_profiles sp join prof on prof.id = sp.id where sp.pro_until > now())),
    -- Where to recruit: Owners per Pet Sitter, requests and missions by city.
    'cities', (select coalesce(jsonb_agg(c order by (c ->> 'members')::int desc), '[]'::jsonb) from (
      select jsonb_build_object(
        'city', p.city_id,
        'country', min(p.country),
        'members', count(*),
        'owners', count(*) filter (where p.role = 'owner'),
        'sitters', count(*) filter (where p.role = 'sitter'),
        'requests', (select count(*) from public.booking_requests r join public.profiles op on op.id = r.owner_id
                      where op.city_id = p.city_id and r.created_at >= v_from),
        'paid_missions', (select count(*) from paid where paid.city_id = p.city_id)) as c
      from prof p group by p.city_id
      order by count(*) desc limit 30) y)
  ) into v_out;
  return v_out;
end;
$$;
revoke all on function public.admin_marketing(integer, text) from public, anon;
grant execute on function public.admin_marketing(integer, text) to authenticated;

-- ---- Tips, apart from mission money --------------------------------------------------------------------------
create or replace function public.admin_tips(p_days integer default 30, p_country text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_from timestamptz := case when p_days is null then '-infinity'::timestamptz else now() - make_interval(days => greatest(p_days, 1)) end;
  v_out jsonb;
begin
  perform private.admin_guard();
  with
  t as (
    select t.* from public.mission_tips t
    join public.missions m on m.id = t.mission_id join public.booking_requests r on r.id = m.request_id
    where t.paid_at >= v_from and t.status in ('paid', 'transferred', 'reversed') and (p_country is null or r.country = p_country)
  ),
  done as (
    select m.id from public.missions m join public.booking_requests r on r.id = m.request_id
    where m.status = 'completed' and m.ended_at >= v_from and (p_country is null or r.country = p_country)
  )
  select jsonb_build_object(
    'tips', (select count(*) from t where status <> 'reversed'),
    'completed_missions', (select count(*) from done),
    'with_tip', (select count(*) from done where exists (select 1 from t where t.mission_id = done.id and t.status <> 'reversed')),
    'reversed', (select count(*) from t where status = 'reversed'),
    'waiting_transfer', (select count(*) from t where status = 'paid'),
    'presets', jsonb_build_object(
      '500', (select count(*) from t where amount_cents = 500 and status <> 'reversed'),
      '1000', (select count(*) from t where amount_cents = 1000 and status <> 'reversed'),
      '1500', (select count(*) from t where amount_cents = 1500 and status <> 'reversed'),
      'other', (select count(*) from t where amount_cents not in (500, 1000, 1500) and status <> 'reversed')),
    'money', (select coalesce(jsonb_object_agg(currency, jsonb_build_object(
        'tips', n, 'amount', amount, 'fees', fees, 'net', net, 'avg', avg_cents)), '{}'::jsonb) from (
      select currency, count(*) as n, sum(amount_cents) as amount, sum(fee_cents) as fees, sum(net_cents) as net,
             round(avg(amount_cents)) as avg_cents
      from t where status <> 'reversed' group by currency) x)
  ) into v_out;
  return v_out;
end;
$$;
revoke all on function public.admin_tips(integer, text) from public, anon;
grant execute on function public.admin_tips(integer, text) to authenticated;

-- One line per tip paid between two dates, for the accounting workbook (never a member's name).
create or replace function public.admin_tips_export(p_from date, p_to date, p_country text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.admin_guard();
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'request_id', r.id, 'paid_at', t.paid_at::date, 'transferred_at', t.transferred_at::date,
      'country', r.country, 'currency', t.currency, 'status', t.status,
      'amount', t.amount_cents, 'fee', t.fee_cents, 'net', t.net_cents) order by t.paid_at), '[]'::jsonb)
    from public.mission_tips t
    join public.missions m on m.id = t.mission_id join public.booking_requests r on r.id = m.request_id
    where t.status in ('paid', 'transferred', 'reversed')
      and t.paid_at::date between p_from and p_to
      and (p_country is null or r.country = p_country));
end;
$$;
revoke all on function public.admin_tips_export(date, date, text) from public, anon;
grant execute on function public.admin_tips_export(date, date, text) to authenticated;

-- ---- What moved to admin_growth leaves the older functions ---------------------------------------------------
-- admin_dashboard: subscriptions are read from admin_growth now.
do $$
declare
  v_def text := pg_get_functiondef('public.admin_dashboard(integer, text)'::regprocedure);
  v_new text;
begin
  v_new := regexp_replace(v_def, '''subscriptions'', jsonb_build_object\(.*?''pro_ending'',[^\n]*\n', '', '');
  if v_new = v_def then raise exception 'admin_dashboard subscriptions block not found'; end if;
  execute v_new;
end $$;
-- admin_insights: the estimated subscription revenue (old prices) is replaced by admin_growth's.
do $$
declare
  v_def text := pg_get_functiondef('public.admin_insights(integer, text)'::regprocedure);
  v_new text;
begin
  v_new := regexp_replace(v_def, ',\s*-- Monthly recurring revenue.*?\* 7900 / 12\)', '', '');
  if v_new = v_def then raise exception 'admin_insights mrr block not found'; end if;
  execute v_new;
end $$;
