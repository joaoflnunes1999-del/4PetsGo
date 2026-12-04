-- Admin dashboard, more (founder's request of 04/12/2026): month-by-month series for the charts and the accounting
-- export, more indicators, and one line per mission for Excel. Still only for the admin with the second factor;
-- the mission lines carry identifiers, dates and amounts, never a member's name, e-mail or address.

create or replace function private.admin_guard()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin((select auth.uid())) then raise exception 'ADMIN_REQUIRED'; end if;
  if private.session_aal() <> 'aal2' then raise exception 'MFA_REQUIRED'; end if;
end;
$$;
revoke all on function private.admin_guard() from public, anon;
grant execute on function private.admin_guard() to authenticated;

-- Month by month (the last p_months months, this one included), and day by day over 30 days.
create or replace function public.admin_timeseries(p_months integer default 12, p_country text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_months integer := least(greatest(coalesce(p_months, 12), 1), 60);
  v_start date := (date_trunc('month', now()) - make_interval(months => v_months - 1))::date;
  v_out jsonb;
begin
  perform private.admin_guard();
  with
  months as (select generate_series(v_start, date_trunc('month', now())::date, interval '1 month')::date as m),
  days as (select generate_series(current_date - 29, current_date, interval '1 day')::date as d),
  prof as (select * from public.profiles where deleted_at is null and (p_country is null or country = p_country)),
  mis as (
    select m.*, r.service, r.currency, mp.amount_cents as paid_cents, mp.refunded_cents, mp.paid_at
    from public.missions m join public.booking_requests r on r.id = m.request_id
    left join public.mission_payments mp on mp.mission_id = m.id and mp.status = 'paid'
    where p_country is null or r.country = p_country
  ),
  req as (select * from public.booking_requests where p_country is null or country = p_country)
  select jsonb_build_object(
    'months', (select jsonb_agg(jsonb_build_object(
      'month', to_char(mo.m, 'YYYY-MM'),
      'new_owners', (select count(*) from prof where role = 'owner' and date_trunc('month', created_at)::date = mo.m),
      'new_sitters', (select count(*) from prof where role = 'sitter' and date_trunc('month', created_at)::date = mo.m),
      'requests', (select count(*) from req where date_trunc('month', created_at)::date = mo.m),
      'paid_missions', (select count(*) from mis where confirmed_at is not null and date_trunc('month', confirmed_at)::date = mo.m),
      'completed', (select count(*) from mis where status = 'completed' and date_trunc('month', ended_at)::date = mo.m),
      'cancelled', (select count(*) from mis where status = 'cancelled' and date_trunc('month', cancelled_at)::date = mo.m),
      'money', (select jsonb_object_agg(c.cur, jsonb_build_object(
        'paid', (select coalesce(sum(paid_cents), 0) from mis where currency = c.cur and date_trunc('month', paid_at)::date = mo.m),
        'owner_fees', (select coalesce(sum(owner_fee_cents - coalesce(owner_fee_refund_cents, 0)), 0) from mis
                       where currency = c.cur and confirmed_at is not null and date_trunc('month', confirmed_at)::date = mo.m),
        'commissions', (select coalesce(sum(round(price_cents * sitter_commission_rate)), 0) from mis
                        where currency = c.cur and status = 'completed' and date_trunc('month', ended_at)::date = mo.m),
        'to_sitters', (select coalesce(sum(coalesce(sitter_earned_cents, 0)), 0) from mis
                       where currency = c.cur and status = 'completed' and date_trunc('month', ended_at)::date = mo.m),
        'refunded', (select coalesce(sum(refund_cents), 0) from mis
                     where currency = c.cur and status = 'cancelled' and date_trunc('month', cancelled_at)::date = mo.m)))
        from (values ('EUR'), ('CHF')) c(cur))
    ) order by mo.m) from months mo),
    'days', (select jsonb_agg(jsonb_build_object(
      'day', to_char(d.d, 'YYYY-MM-DD'),
      'new_members', (select count(*) from prof where created_at::date = d.d),
      'requests', (select count(*) from req where created_at::date = d.d),
      'paid_missions', (select count(*) from mis where confirmed_at::date = d.d),
      'active', (select count(distinct a.user_id) from private.activity_days a join prof on prof.id = a.user_id where a.day = d.d)
    ) order by d.d) from days d)
  ) into v_out;
  return v_out;
end;
$$;
revoke all on function public.admin_timeseries(integer, text) from public, anon;
grant execute on function public.admin_timeseries(integer, text) to authenticated;

-- More indicators (whole history, or the period).
create or replace function public.admin_insights(p_days integer default 30, p_country text default null)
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
  req as (select * from public.booking_requests where created_at >= v_from and (p_country is null or country = p_country)),
  mis as (
    select m.*, r.service, r.currency, r.country as req_country, r.days as req_days
    from public.missions m join public.booking_requests r on r.id = m.request_id
    where m.created_at >= v_from and (p_country is null or r.country = p_country)
  ),
  paid as (select * from mis where confirmed_at is not null),
  first_answer as (
    select r.id, min(f.created_at) - r.created_at as wait
    from req r join public.offers f on f.request_id = r.id and f.by_party = 'sitter'
    group by r.id, r.created_at
  )
  select jsonb_build_object(
    'averages', (select coalesce(jsonb_object_agg(s.service, jsonb_build_object(
        'missions', (select count(*) from paid where service = s.service),
        'avg_price', (select round(avg(price_cents)) from paid where service = s.service),
        'avg_days', (select round(avg(req_days), 1) from paid where service = s.service),
        'avg_platform', (select round(avg(owner_fee_cents + round(price_cents * sitter_commission_rate))) from paid where service = s.service))), '{}'::jsonb)
      from (values ('boarding'), ('homeVisits'), ('dogWalking')) s(service)),
    'conversion', jsonb_build_object(
      'requests', (select count(*) from req),
      'answered', (select count(*) from first_answer),
      'paid', (select count(*) from req where exists (select 1 from public.missions m where m.request_id = req.id and m.confirmed_at is not null)),
      'median_answer_minutes', (select round(extract(epoch from percentile_cont(0.5) within group (order by wait)) / 60) from first_answer)),
    'loyalty', jsonb_build_object(
      'owners_with_mission', (select count(distinct owner_id) from paid),
      'returning_owners', (select count(*) from (select owner_id from paid group by owner_id having count(*) >= 2) x),
      'sitters_with_mission', (select count(distinct sitter_id) from paid),
      'club_missions', (select count(*) from paid where owner_club)),
    'cancellations', jsonb_build_object(
      'paid', (select count(*) from paid),
      'cancelled', (select count(*) from paid where status = 'cancelled'),
      'by_owner', (select count(*) from paid where status = 'cancelled' and cancelled_by = 'owner'),
      'by_sitter', (select count(*) from paid where status = 'cancelled' and cancelled_by = 'sitter'),
      'closed_accounts', (select count(*) from paid where closed_by_account is not null)),
    'countries', (select coalesce(jsonb_agg(x order by (x ->> 'members')::int desc), '[]'::jsonb) from (
        select jsonb_build_object(
          'country', c.country,
          'members', (select count(*) from public.profiles p where p.deleted_at is null and p.country = c.country),
          'owners', (select count(*) from public.profiles p where p.deleted_at is null and p.country = c.country and p.role = 'owner'),
          'sitters', (select count(*) from public.profiles p where p.deleted_at is null and p.country = c.country and p.role = 'sitter'),
          'paid_missions', (select count(*) from paid where req_country = c.country)) as x
        from (select distinct country from public.profiles where deleted_at is null and country is not null
              and (p_country is null or country = p_country)) c) y),
    'payments_health', jsonb_build_object(
      'jobs_pending', (select count(*) from private.stripe_jobs where status = 'pending'),
      'jobs_failed', (select count(*) from private.stripe_jobs where status = 'failed'),
      'checkout_open', (select count(*) from public.mission_payments where status = 'open'),
      'sitters_without_payout', (select count(*) from prof where role = 'sitter'
        and not exists (select 1 from public.stripe_accounts sa where sa.profile_id = prof.id and sa.payouts_enabled))),
    -- Monthly recurring revenue of the subscriptions, estimated from the list prices (Stripe has the exact figures).
    'subscriptions_mrr_cents', jsonb_build_object(
      'club', (select count(*) from prof where club_until > now()) * 4990 / 12,
      'pro_monthly', (select count(*) from public.sitter_subscriptions ss join prof on prof.id = ss.profile_id where ss.status = 'active' and ss.plan = 'monthly') * 990,
      'pro_yearly', (select count(*) from public.sitter_subscriptions ss join prof on prof.id = ss.profile_id where ss.status = 'active' and ss.plan = 'yearly') * 7900 / 12)
  ) into v_out;
  return v_out;
end;
$$;
revoke all on function public.admin_insights(integer, text) from public, anon;
grant execute on function public.admin_insights(integer, text) to authenticated;

-- One line per mission between two dates (creation date of the mission), for the accounting workbook.
create or replace function public.admin_missions_export(p_from date, p_to date, p_country text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.admin_guard();
  if p_to < p_from or p_to - p_from > 1100 then raise exception 'INVALID_PERIOD'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'request_id', r.id,
      'created', m.created_at::date,
      'paid_at', mp.paid_at::date,
      'start', m.start_date,
      'end', m.end_date,
      'ended_at', m.ended_at::date,
      'service', r.service,
      'country', r.country,
      'currency', r.currency,
      'status', m.status,
      'price', m.price_cents,
      'owner_fee', m.owner_fee_cents,
      'owner_fee_refund', coalesce(m.owner_fee_refund_cents, 0),
      'commission_rate', m.sitter_commission_rate,
      'commission', case when m.status = 'completed' then round(m.price_cents * m.sitter_commission_rate) else 0 end,
      'sitter_earned', coalesce(m.sitter_earned_cents, 0),
      'refund', coalesce(m.refund_cents, 0),
      'paid', coalesce(mp.amount_cents, 0),
      'owner_club', m.owner_club,
      'cancelled_by', m.cancelled_by
    ) order by m.created_at)
    from public.missions m
    join public.booking_requests r on r.id = m.request_id
    left join public.mission_payments mp on mp.mission_id = m.id
    where m.created_at::date between p_from and p_to and (p_country is null or r.country = p_country)
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_missions_export(date, date, text) from public, anon;
grant execute on function public.admin_missions_export(date, date, text) to authenticated;
