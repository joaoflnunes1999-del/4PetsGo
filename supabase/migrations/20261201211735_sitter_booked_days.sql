-- Pet Sitter agenda and booking calendar (founder's request, 01/12/2026): the days a Pet Sitter is already taken
-- by a mission, for any signed-in member. Only the days come out: never the owner, the price or the request.
-- A sitter busy on the chosen dates is hidden from search, and those days are blocked in the booking calendar.
create or replace function public.sitter_booked_days(p_sitter_ids uuid[])
returns table (sitter_id uuid, day date)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct t.sitter_id, t.day
  from (
    -- Missions not finished or cancelled.
    select m.sitter_id, generate_series(m.start_date, m.end_date, interval '1 day')::date as day
    from public.missions m
    where m.sitter_id = any (p_sitter_ids)
      and m.status in ('pending_payment', 'confirmed', 'in_progress')
    union all
    -- Requests locked on a sitter whose mission does not exist yet.
    select r.locked_sitter_id, generate_series(r.start_date, r.start_date + (case when r.service = 'dogWalking' then 0 else r.days - 1 end), interval '1 day')::date
    from public.booking_requests r
    where r.locked_sitter_id = any (p_sitter_ids)
      and r.status = 'locked'
      and not exists (select 1 from public.missions m where m.request_id = r.id)
  ) t
  where (select auth.uid()) is not null
    and t.day >= current_date
    and coalesce(cardinality(p_sitter_ids), 0) <= 500;
$$;

revoke all on function public.sitter_booked_days(uuid[]) from public, anon;
grant execute on function public.sitter_booked_days(uuid[]) to authenticated;
