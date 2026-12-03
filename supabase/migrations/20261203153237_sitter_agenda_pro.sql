-- Agenda Pro (founder's decision of 03/12/2026).
--  1. Capacity: a Pro Pet Sitter takes several home visits and walks on the same day, up to the numbers they set.
--     Boarding stays one at a time (two stays at once would need both Owners' prior agreement: not offered).
--  2. Rules: weekly days off, a pause of n days between two stays, a minimum notice for new requests.
--  3. Demand map: how many requests cover each coming day in their area (25 km), counts only.
-- A free Pet Sitter keeps today's rule: a day with any mission is taken. Settings stay stored when Pro ends but
-- only apply while Pro is active.

alter table public.sitter_profiles
  add column max_visits_per_day smallint not null default 1 check (max_visits_per_day between 1 and 8),
  add column max_walks_per_day smallint not null default 1 check (max_walks_per_day between 1 and 10),
  add column weekly_off_days smallint[] not null default '{}'
    check (weekly_off_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[] and cardinality(weekly_off_days) <= 6),
  add column boarding_gap_days smallint not null default 0 check (boarding_gap_days between 0 and 3),
  add column min_notice_days smallint not null default 0 check (min_notice_days between 0 and 14);

-- What each coming day already holds for a Pet Sitter: a stay, how many visits, how many walks.
-- Missions not finished or cancelled, and locked requests whose mission does not exist yet (as sitter_booked_days).
create or replace function private.sitter_loads(p_sitter uuid, p_exclude text default null)
returns table (day date, boarding boolean, visits integer, walks integer)
language sql
stable
security definer
set search_path = ''
as $$
  with b as (
    select r.service, r.start_date,
           r.start_date + (case when r.service = 'dogWalking' then 0 else r.days - 1 end) as last_date,
           case when r.service = 'dogWalking' then r.days else 1 end as units
    from public.booking_requests r
    where r.id is distinct from p_exclude
      and (
        (r.locked_sitter_id = p_sitter and r.status = 'locked'
          and not exists (select 1 from public.missions m where m.request_id = r.id))
        or exists (select 1 from public.missions m where m.request_id = r.id and m.sitter_id = p_sitter
                     and m.status in ('pending_payment', 'confirmed', 'in_progress'))
      )
  )
  select g::date, bool_or(b.service = 'boarding'),
         coalesce(sum(case when b.service = 'homeVisits' then b.units end), 0)::integer,
         coalesce(sum(case when b.service = 'dogWalking' then b.units end), 0)::integer
  from b, generate_series(b.start_date, b.last_date, interval '1 day') g
  group by g;
$$;
revoke all on function private.sitter_loads(uuid, text) from public, anon, authenticated;

-- Can this Pet Sitter take this request? null when yes, else the error code.
-- p_new: a request reaching the sitter (notice and days off apply); false when it is being locked (only the
-- days themselves: holidays, capacity, pause), so a deal under way is not broken by a later change of rules.
create or replace function private.sitter_take_check(p_sitter uuid, p_request text, p_new boolean)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_req public.booking_requests;
  v_s public.sitter_profiles;
  v_pro boolean;
  v_last date;
  v_units integer;
begin
  select * into v_req from public.booking_requests where id = p_request;
  select * into v_s from public.sitter_profiles where id = p_sitter;
  if v_req.id is null or v_s.id is null then return null; end if;
  v_last := v_req.start_date + (case when v_req.service = 'dogWalking' then 0 else v_req.days - 1 end);
  v_units := case when v_req.service = 'dogWalking' then v_req.days else 1 end;
  if exists (select 1 from unnest(v_s.unavailable_dates) d where d between v_req.start_date and v_last) then
    return 'SITTER_UNAVAILABLE_DATES';
  end if;
  v_pro := private.is_pro(p_sitter);
  if v_pro and p_new then
    if v_req.start_date < current_date + v_s.min_notice_days then return 'SITTER_MIN_NOTICE'; end if;
    if exists (select 1 from generate_series(v_req.start_date, v_last, interval '1 day') g
               where extract(isodow from g)::smallint = any (v_s.weekly_off_days)) then
      return 'SITTER_DAY_OFF';
    end if;
  end if;
  if exists (
    select 1 from private.sitter_loads(p_sitter, v_req.id) l
    where l.day between v_req.start_date and v_last
      and (not v_pro
           or v_req.service = 'boarding'
           or l.boarding
           or (v_req.service = 'homeVisits' and l.visits + v_units > v_s.max_visits_per_day)
           or (v_req.service = 'dogWalking' and l.walks + v_units > v_s.max_walks_per_day))
  ) then
    return 'SITTER_UNAVAILABLE_DATES';
  end if;
  -- Pause between two stays.
  if v_pro and v_req.service = 'boarding' and v_s.boarding_gap_days > 0 and exists (
    select 1 from private.sitter_loads(p_sitter, v_req.id) l
    where l.boarding
      and (l.day between v_req.start_date - v_s.boarding_gap_days and v_req.start_date - 1
           or l.day between v_last + 1 and v_last + v_s.boarding_gap_days)
  ) then
    return 'SITTER_UNAVAILABLE_DATES';
  end if;
  return null;
end;
$$;
revoke all on function private.sitter_take_check(uuid, text, boolean) from public, anon, authenticated;

-- A request reaches a Pet Sitter only if they can take it (replaces the holidays-and-taken-days check).
create or replace function private.thread_sitter_free()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  v_code := private.sitter_take_check(new.sitter_id, new.request_id, true);
  if v_code is not null then raise exception '%', v_code; end if;
  return new;
end;
$$;

-- When a deal is struck, the days must still be free: two Owners negotiating the last visit of a day with the
-- same Pet Sitter cannot both lock it. One lock per Pet Sitter at a time.
create or replace function private.request_lock_fits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if new.status = 'locked' and old.status is distinct from 'locked' and new.locked_sitter_id is not null then
    perform pg_advisory_xact_lock(hashtextextended('sitter-agenda:' || new.locked_sitter_id::text, 0));
    v_code := private.sitter_take_check(new.locked_sitter_id, new.id, false);
    if v_code is not null then raise exception '%', v_code; end if;
  end if;
  return new;
end;
$$;
drop trigger if exists a10_lock_fits on public.booking_requests;
create trigger a10_lock_fits before update on public.booking_requests
  for each row execute function private.request_lock_fits();

-- The app's view of each Pet Sitter's coming days (search, booking calendar, agenda): only loads, no request.
create or replace function public.sitter_day_loads(p_sitter_ids uuid[])
returns table (sitter_id uuid, day date, boarding boolean, visits integer, walks integer)
language sql
volatile
security definer
set search_path = ''
as $$
  select s.id, l.day, l.boarding, l.visits, l.walks
  from unnest(p_sitter_ids) s(id), private.sitter_loads(s.id) l
  where (select auth.uid()) is not null
    and l.day >= current_date
    and coalesce(cardinality(p_sitter_ids), 0) <= 500;
$$;
revoke all on function public.sitter_day_loads(uuid[]) from public, anon;
grant execute on function public.sitter_day_loads(uuid[]) to authenticated;

-- Pro: requests covering each of the next p_days days, sent to other Pet Sitters within 25 km. Counts only.
create or replace function public.my_area_demand(p_days integer default 180)
returns table (day date, requests integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_lat double precision;
  v_lng double precision;
begin
  if v_me is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not private.is_pro(v_me) then raise exception 'PRO_REQUIRED'; end if;
  select s.lat, s.lng into v_lat, v_lng from public.sitter_profiles s where s.id = v_me;
  if v_lat is null then raise exception 'SITTERS_ONLY'; end if;
  return query
    with reqs as (
      select distinct r.id, r.start_date,
             r.start_date + (case when r.service = 'dogWalking' then 0 else r.days - 1 end) as last_date
      from public.negotiation_threads t
      join public.booking_requests r on r.id = t.request_id
      join public.sitter_profiles s on s.id = t.sitter_id
      where t.sitter_id <> v_me
        and r.start_date + (case when r.service = 'dogWalking' then 0 else r.days - 1 end) >= current_date
        and r.start_date < current_date + least(greatest(p_days, 1), 366)
        and sqrt(power((s.lat - v_lat) * 111, 2) + power((s.lng - v_lng) * 111 * cos(radians(v_lat)), 2)) <= 25
    )
    select g::date, count(*)::integer
    from reqs, generate_series(greatest(reqs.start_date, current_date), reqs.last_date, interval '1 day') g
    where g < current_date + least(greatest(p_days, 1), 366)
    group by g
    order by g;
end;
$$;
revoke all on function public.my_area_demand(integer) from public, anon;
grant execute on function public.my_area_demand(integer) to authenticated;
