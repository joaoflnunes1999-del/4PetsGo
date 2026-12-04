-- Admin dashboard (founder's request of 04/12/2026): a dedicated admin account (e-mail + password, no Owner or Pet
-- Sitter profile) reads the business numbers inside the app. Only totals and percentages, never a name, e-mail,
-- address or message. Admins are listed on the server only (private.admins, written with SQL by the founder), and
-- the numbers need the second factor (TOTP, session aal2): a stolen password alone opens nothing.
--
-- « Online » needs activity: the app calls public.touch_activity() every few minutes while a page is visible
-- (one row per member updated at most every 2 minutes, one row per member and day).

create table private.admins (
  user_id uuid primary key,
  created_at timestamptz not null default now()
);

create table private.member_activity (
  user_id uuid primary key,
  last_seen timestamptz not null default now()
);
create table private.activity_days (
  user_id uuid not null,
  day date not null default current_date,
  primary key (day, user_id)
);

create or replace function public.touch_activity()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then return; end if;
  insert into private.member_activity (user_id, last_seen) values (v_uid, now())
    on conflict (user_id) do update set last_seen = now()
    where private.member_activity.last_seen < now() - interval '2 minutes';
  insert into private.activity_days (user_id, day) values (v_uid, current_date) on conflict do nothing;
end;
$$;
revoke all on function public.touch_activity() from public, anon;
grant execute on function public.touch_activity() to authenticated;

-- Admin, and signed in with the second factor?
create or replace function private.session_aal()
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', 'aal1');
$$;

-- The app asks only about itself: is this account an admin, and is the second factor done?
create or replace function public.my_admin_status()
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'admin', exists (select 1 from private.admins where user_id = (select auth.uid())),
    'mfa', private.session_aal() = 'aal2');
$$;
revoke all on function public.my_admin_status() from public, anon;
grant execute on function public.my_admin_status() to authenticated;

create or replace function public.admin_dashboard(p_days integer default 30, p_country text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_from timestamptz := case when p_days is null then '-infinity'::timestamptz else now() - make_interval(days => greatest(p_days, 1)) end;
  v_out jsonb;
begin
  if v_uid is null or not exists (select 1 from private.admins where user_id = v_uid) then raise exception 'ADMIN_REQUIRED'; end if;
  if private.session_aal() <> 'aal2' then raise exception 'MFA_REQUIRED'; end if;

  with
  prof as (
    select p.* from public.profiles p
    where p.deleted_at is null and (p_country is null or p.country = p_country)
  ),
  req as (
    select r.* from public.booking_requests r
    where r.created_at >= v_from and (p_country is null or r.country = p_country)
  ),
  mis as (
    select m.*, r.service, r.currency, r.country, mp.status as pay_status, mp.amount_cents as paid_cents,
           mp.refunded_cents, mp.transferred_cents
    from public.missions m
    join public.booking_requests r on r.id = m.request_id
    left join public.mission_payments mp on mp.mission_id = m.id
    where m.created_at >= v_from and (p_country is null or r.country = p_country)
  ),
  new_owners as (select id from prof where role = 'owner' and created_at >= v_from),
  new_sitters as (select id from prof where role = 'sitter' and created_at >= v_from)
  select jsonb_build_object(
    'generated_at', now(),
    'days', p_days,
    'country', p_country,
    'users', jsonb_build_object(
      'owners', (select count(*) from prof where role = 'owner'),
      'sitters', (select count(*) from prof where role = 'sitter'),
      'new_owners', (select count(*) from new_owners),
      'new_sitters', (select count(*) from new_sitters),
      'deleted', (select count(*) from public.profiles where deleted_at >= v_from)),
    'pets', jsonb_build_object(
      'dogs', (select count(*) from public.pets pe join prof on prof.id = pe.owner_id where pe.species = 'dog'),
      'cats', (select count(*) from public.pets pe join prof on prof.id = pe.owner_id where pe.species = 'cat')),
    'activity', jsonb_build_object(
      'online', (select count(*) from private.member_activity a join prof on prof.id = a.user_id where a.last_seen >= now() - interval '5 minutes'),
      'today', (select count(distinct a.user_id) from private.activity_days a join prof on prof.id = a.user_id where a.day = current_date),
      'week', (select count(distinct a.user_id) from private.activity_days a join prof on prof.id = a.user_id where a.day > current_date - 7),
      'month', (select count(distinct a.user_id) from private.activity_days a join prof on prof.id = a.user_id where a.day > current_date - 30)),
    'missions', (
      select coalesce(jsonb_object_agg(s.service, jsonb_build_object(
        'accepted', (select count(*) from mis where mis.service = s.service),
        'awaiting_payment', (select count(*) from mis where mis.service = s.service and mis.status = 'pending_payment'),
        'validated', (select count(*) from mis where mis.service = s.service and mis.status in ('confirmed', 'in_progress', 'completed')),
        'in_progress', (select count(*) from mis where mis.service = s.service and mis.status = 'in_progress'),
        'completed', (select count(*) from mis where mis.service = s.service and mis.status = 'completed'),
        'cancelled_owner', (select count(*) from mis where mis.service = s.service and mis.status = 'cancelled' and mis.cancelled_by = 'owner'),
        'cancelled_sitter', (select count(*) from mis where mis.service = s.service and mis.status = 'cancelled' and mis.cancelled_by = 'sitter'),
        'requests', (select count(*) from req where req.service = s.service))), '{}'::jsonb)
      from (values ('boarding'), ('homeVisits'), ('dogWalking')) s(service)),
    'money', (
      select coalesce(jsonb_object_agg(c.currency, jsonb_build_object(
        'paid', (select coalesce(sum(paid_cents), 0) from mis where mis.currency = c.currency and pay_status = 'paid'),
        'refunded', (select coalesce(sum(refunded_cents), 0) from mis where mis.currency = c.currency and pay_status = 'paid'),
        'owner_fees', (select coalesce(sum(owner_fee_cents - coalesce(owner_fee_refund_cents, 0)), 0) from mis
                       where mis.currency = c.currency and mis.status in ('confirmed', 'in_progress', 'completed', 'cancelled') and mis.confirmed_at is not null),
        'commissions', (select coalesce(sum(round(price_cents * sitter_commission_rate)), 0) from mis
                        where mis.currency = c.currency and mis.status = 'completed'),
        'to_sitters', (select coalesce(sum(w.amount_cents), 0) from public.wallet_entries w join mis on mis.id = w.mission_id
                       where w.currency = c.currency and w.status in ('available', 'paid_out')),
        'held', (select coalesce(sum(w.amount_cents), 0) from public.wallet_entries w join mis on mis.id = w.mission_id
                 where w.currency = c.currency and w.status = 'held'))), '{}'::jsonb)
      from (values ('EUR'), ('CHF')) c(currency)),
    'subscriptions', jsonb_build_object(
      'club_active', (select count(*) from prof where club_until > now()),
      'club_new', (select count(*) from public.owner_subscriptions o join prof on prof.id = o.profile_id where o.created_at >= v_from),
      'club_ending', (select count(*) from public.owner_subscriptions o join prof on prof.id = o.profile_id where o.cancel_at_period_end and o.status = 'active'),
      'pro_active', (select count(*) from public.sitter_profiles sp join prof on prof.id = sp.id where sp.pro_until > now()),
      'pro_monthly', (select count(*) from public.sitter_subscriptions ss join prof on prof.id = ss.profile_id where ss.status = 'active' and ss.plan = 'monthly'),
      'pro_yearly', (select count(*) from public.sitter_subscriptions ss join prof on prof.id = ss.profile_id where ss.status = 'active' and ss.plan = 'yearly'),
      'pro_ending', (select count(*) from public.sitter_subscriptions ss join prof on prof.id = ss.profile_id where ss.cancel_at_period_end and ss.status = 'active')),
    'quality', jsonb_build_object(
      'rating', (select round(avg(rv.rating), 2) from public.reviews rv join mis on mis.id = rv.mission_id where rv.author_role = 'owner'),
      'reviews', (select count(*) from public.reviews rv join mis on mis.id = rv.mission_id),
      'first_night_sent', (select count(*) from public.first_night_reports f join mis on mis.id = f.mission_id),
      'boarding_started', (select count(*) from mis where service = 'boarding' and started_at is not null),
      'sitters_payout_ready', (select count(*) from public.stripe_accounts sa join prof on prof.id = sa.profile_id where sa.payouts_enabled)),
    -- Where Owners stop before a mission is locked: Owners who signed up in the period, step by step.
    'owner_funnel', jsonb_build_array(
      jsonb_build_object('step', 'signed_up', 'n', (select count(*) from new_owners)),
      jsonb_build_object('step', 'pet_added', 'n', (select count(*) from new_owners o where exists (select 1 from public.pets pe where pe.owner_id = o.id))),
      jsonb_build_object('step', 'searched', 'n', (select count(*) from new_owners o where exists (select 1 from public.sitter_stat_events e where e.viewer_id = o.id and e.kind = 'impression'))),
      jsonb_build_object('step', 'profile_opened', 'n', (select count(*) from new_owners o where exists (select 1 from public.sitter_stat_events e where e.viewer_id = o.id and e.kind = 'profile_view'))),
      jsonb_build_object('step', 'request_sent', 'n', (select count(*) from new_owners o where exists (select 1 from public.booking_requests r where r.owner_id = o.id))),
      jsonb_build_object('step', 'sitter_answered', 'n', (select count(*) from new_owners o where exists (
        select 1 from public.offers f join public.booking_requests r on r.id = f.request_id where r.owner_id = o.id and f.by_party = 'sitter'))),
      jsonb_build_object('step', 'price_agreed', 'n', (select count(*) from new_owners o where exists (select 1 from public.missions m where m.owner_id = o.id))),
      jsonb_build_object('step', 'paid', 'n', (select count(*) from new_owners o where exists (
        select 1 from public.missions m where m.owner_id = o.id and m.confirmed_at is not null)))),
    'sitter_funnel', jsonb_build_array(
      jsonb_build_object('step', 'signed_up', 'n', (select count(*) from new_sitters)),
      jsonb_build_object('step', 'published', 'n', (select count(*) from new_sitters s where exists (select 1 from public.sitter_services ss where ss.sitter_id = s.id))),
      jsonb_build_object('step', 'payout_ready', 'n', (select count(*) from new_sitters s where exists (select 1 from public.stripe_accounts sa where sa.profile_id = s.id and sa.payouts_enabled))),
      jsonb_build_object('step', 'first_request', 'n', (select count(*) from new_sitters s where exists (select 1 from public.negotiation_threads t where t.sitter_id = s.id))),
      jsonb_build_object('step', 'first_mission', 'n', (select count(*) from new_sitters s where exists (select 1 from public.missions m where m.sitter_id = s.id and m.confirmed_at is not null)))),
    -- Requests of the period that never became a locked mission, by reason.
    'lost_requests', jsonb_build_object(
      'total', (select count(*) from req),
      'open', (select count(*) from req where status = 'open'),
      'expired', (select count(*) from req where status = 'expired'),
      'cancelled', (select count(*) from req where status = 'cancelled' and not exists (select 1 from public.missions m where m.request_id = req.id)),
      'all_declined', (select count(*) from req where status <> 'locked' and exists (select 1 from public.negotiation_threads t where t.request_id = req.id)
                        and not exists (select 1 from public.negotiation_threads t where t.request_id = req.id and t.status <> 'declined')),
      'never_paid', (select count(*) from req where exists (select 1 from public.missions m where m.request_id = req.id
                      and m.confirmed_at is null and m.status in ('pending_payment', 'cancelled'))))
  ) into v_out;
  return v_out;
end;
$$;
revoke all on function public.admin_dashboard(integer, text) from public, anon;
grant execute on function public.admin_dashboard(integer, text) to authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('purge-activity-days', '41 3 * * *', 'delete from private.activity_days where day < current_date - 400');
  end if;
end $$;
