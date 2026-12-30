-- Dates in the site's search (founder's request of 30/12/2026, mock-up approved): the visitors' list shows only the
-- Pet Sitters free on the chosen days. The availability rules of a request are moved, unchanged, into
-- private.sitter_dates_check (service, first day, number of days, trial night), used by the request check and by the
-- visitors' list: one set of rules.

create or replace function private.sitter_dates_check(
  p_sitter uuid, p_service text, p_start date, p_days integer, p_trial date, p_exclude text, p_new boolean
)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_s public.sitter_profiles;
  v_pro boolean;
  v_last date;
  v_units integer;
begin
  select * into v_s from public.sitter_profiles where id = p_sitter;
  if v_s.id is null or p_start is null or p_days is null then return null; end if;
  v_last := p_start + (case when p_service = 'dogWalking' then 0 else p_days - 1 end);
  v_units := case when p_service = 'dogWalking' then p_days else 1 end;
  if exists (select 1 from unnest(v_s.unavailable_dates) d where d between p_start and v_last) then
    return 'SITTER_UNAVAILABLE_DATES';
  end if;
  -- The trial night needs a free night too (holidays or anything already that day).
  if p_trial is not null and (
       p_trial = any (v_s.unavailable_dates)
       or exists (select 1 from private.sitter_loads(p_sitter, p_exclude) l where l.day = p_trial)) then
    return 'SITTER_UNAVAILABLE_DATES';
  end if;
  v_pro := private.is_pro(p_sitter);
  if v_pro and p_new then
    if p_start < current_date + v_s.min_notice_days then return 'SITTER_MIN_NOTICE'; end if;
    if exists (select 1 from generate_series(p_start, v_last, interval '1 day') g
               where extract(isodow from g)::smallint = any (v_s.weekly_off_days)) then
      return 'SITTER_DAY_OFF';
    end if;
  end if;
  if exists (
    select 1 from private.sitter_loads(p_sitter, p_exclude) l
    where l.day between p_start and v_last
      and (not v_pro
           or p_service = 'boarding'
           or l.boarding
           or (p_service = 'homeVisits' and l.visits + v_units > v_s.max_visits_per_day)
           or (p_service = 'dogWalking' and l.walks + v_units > v_s.max_walks_per_day))
  ) then
    return 'SITTER_UNAVAILABLE_DATES';
  end if;
  if v_pro and p_service = 'boarding' and v_s.boarding_gap_days > 0 and exists (
    select 1 from private.sitter_loads(p_sitter, p_exclude) l
    where l.boarding
      and (l.day between p_start - v_s.boarding_gap_days and p_start - 1
           or l.day between v_last + 1 and v_last + v_s.boarding_gap_days)
  ) then
    return 'SITTER_UNAVAILABLE_DATES';
  end if;
  return null;
end;
$$;
revoke all on function private.sitter_dates_check(uuid, text, date, integer, date, text, boolean) from public, anon, authenticated;

create or replace function private.sitter_take_check(p_sitter uuid, p_request text, p_new boolean)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_req public.booking_requests;
begin
  select * into v_req from public.booking_requests where id = p_request;
  if v_req.id is null then return null; end if;
  return private.sitter_dates_check(p_sitter, v_req.service, v_req.start_date, v_req.days, v_req.trial_date, v_req.id, p_new);
end;
$$;
revoke all on function private.sitter_take_check(uuid, text, boolean) from public, anon, authenticated;

drop function if exists public.public_sitter_cards(double precision, double precision, text);

create or replace function public.public_sitter_cards(
  p_lat double precision, p_lng double precision, p_service text default null,
  p_start date default null, p_days integer default null
)
returns table (
  id uuid, first_name text, avatar_path text, town text, city_id text, country text,
  rating numeric, review_count integer, pro boolean, distance_km integer,
  services text[], review_comment text, review_rating numeric, review_at timestamptz
)
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'INVALID_LOCATION';
  end if;
  if p_service is not null and p_service not in ('boarding', 'homeVisits', 'dogWalking') then
    raise exception 'INVALID_SERVICE';
  end if;
  -- Dates: both or none, from today to a year ahead, 1 to 30 days (the app's calendar limits).
  if (p_start is null) <> (p_days is null)
     or (p_start is not null and (p_start < current_date or p_start > current_date + 365 or p_days not between 1 and 30)) then
    raise exception 'INVALID_DATES';
  end if;
  return query
  with near as (
    select s.id, p.first_name, p.avatar_path, s.town, p.city_id, p.country, s.rating, s.review_count,
      coalesce(s.pro_until > now(), false) as pro,
      (6371 * 2 * asin(sqrt(power(sin(radians(s.lat - p_lat) / 2), 2)
        + cos(radians(p_lat)) * cos(radians(s.lat)) * power(sin(radians(s.lng - p_lng) / 2), 2)))) as km
    from public.sitter_profiles s
    join public.profiles p on p.id = s.id and p.deleted_at is null and p.role = 'sitter'
    where s.lat is not null and s.lng is not null
  ), offered as (
    select v.sitter_id, array_agg(v.type order by v.type) as types
    from public.sitter_services v
    group by v.sitter_id
  )
  select n.id, n.first_name, n.avatar_path, n.town, n.city_id, n.country, n.rating, coalesce(n.review_count, 0),
    n.pro,
    greatest(1, round(n.km))::int, o.types,
    lr.comment, lr.rating, lr.created_at
  from near n
  join offered o on o.sitter_id = n.id
  left join lateral (
    select r.comment, r.rating, r.created_at from public.reviews r
    where r.target_id = n.id and r.author_role = 'owner' and coalesce(r.comment, '') <> ''
      and private.review_is_published(r.mission_id)
    order by r.created_at desc limit 1
  ) lr on true
  where n.km <= 30 and (p_service is null or p_service = any(o.types))
    and (p_start is null
         or private.sitter_dates_check(n.id, coalesce(p_service, 'boarding'), p_start, p_days, null, null, true) is null)
  order by n.km, n.id
  limit 30;
end $$;

revoke execute on function public.public_sitter_cards(double precision, double precision, text, date, integer) from public;
grant execute on function public.public_sitter_cards(double precision, double precision, text, date, integer) to anon, authenticated;
