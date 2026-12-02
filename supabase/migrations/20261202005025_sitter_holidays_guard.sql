-- A request never reaches a Pet Sitter on holiday or already taken on its dates (founder's bug, 02/12/2026: an Owner
-- could send a request on days marked as holidays in the sitter's agenda, the app having an old copy of it).
-- Checked when the thread is created, whatever the client: holidays (sitter_profiles.unavailable_dates), missions
-- not finished or cancelled, and requests already locked on that sitter (same days as public.sitter_booked_days).
create or replace function private.sitter_free_on(p_sitter uuid, p_start date, p_last date, p_request text default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
      select 1 from public.sitter_profiles s
      where s.id = p_sitter and exists (select 1 from unnest(s.unavailable_dates) d where d between p_start and p_last)
    )
    and not exists (
      select 1 from public.missions m
      where m.sitter_id = p_sitter and m.status in ('pending_payment', 'confirmed', 'in_progress')
        and m.start_date <= p_last and m.end_date >= p_start
    )
    and not exists (
      select 1 from public.booking_requests r
      where r.locked_sitter_id = p_sitter and r.status = 'locked' and r.id is distinct from p_request
        and r.start_date <= p_last
        and r.start_date + (case when r.service = 'dogWalking' then 0 else r.days - 1 end) >= p_start
        -- Once the mission exists, its own status decides (a finished or cancelled mission frees the days).
        and not exists (select 1 from public.missions m where m.request_id = r.id)
    );
$$;
revoke all on function private.sitter_free_on(uuid, date, date, text) from public, anon, authenticated;

create or replace function private.thread_sitter_free()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.booking_requests;
begin
  select * into v_req from public.booking_requests where id = new.request_id;
  if not private.sitter_free_on(new.sitter_id, v_req.start_date,
      v_req.start_date + (case when v_req.service = 'dogWalking' then 0 else v_req.days - 1 end), v_req.id) then
    raise exception 'SITTER_UNAVAILABLE_DATES';
  end if;
  return new;
end;
$$;

drop trigger if exists a10_sitter_free on public.negotiation_threads;
create trigger a10_sitter_free before insert on public.negotiation_threads
  for each row execute function private.thread_sitter_free();
