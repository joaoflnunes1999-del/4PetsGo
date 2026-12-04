-- Home visits and dog walks without hand-over codes (founder's decision of 04/12/2026: the Owner and the Pet Sitter
-- may not meet on the first day). Boarding keeps its codes. For visits and walks:
--  * start: the Pet Sitter taps « Commencer la mission » from the first day (start_mission_now): the mission starts and
--    the Pet Sitter's share is held, as with the drop-off code;
--  * end: the Pet Sitter taps « Terminer la mission » (request_mission_end; before the last day, with the same reasons
--    as the early pick-up code), the Owner confirms with « Tout s'est bien passé » (confirm_mission_end); without an
--    answer, the mission ends by itself 48 hours later (private.auto_end_missions, hourly cron). Ending settles the
--    mission exactly like the pick-up code (private.settle_mission_end: share available, Paw Points, refunds).
--  * the code functions refuse visits and walks (NO_CODES_FOR_SERVICE).

alter table public.missions add column finish_requested_at timestamptz;
alter table public.missions add column finish_reason text check (finish_reason is null or finish_reason in ('completed', 'early_owner', 'early_sitter'));

create or replace function private.mission_without_codes(p_mission_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select r.service in ('homeVisits', 'dogWalking')
  from public.missions m join public.booking_requests r on r.id = m.request_id
  where m.id = p_mission_id;
$$;
revoke execute on function private.mission_without_codes(uuid) from public, anon;
grant execute on function private.mission_without_codes(uuid) to authenticated;

-- Start of a mission (drop-off code or « Commencer »): in progress, the Pet Sitter's share held.
create or replace function private.start_mission_core(p_mission_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_share integer;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  v_share := v_m.price_cents - round(v_m.price_cents * v_m.sitter_commission_rate);
  update public.missions set status = 'in_progress', started_at = now() where id = p_mission_id;
  insert into public.wallet_entries (sitter_id, mission_id, amount_cents, currency)
  select v_m.sitter_id, v_m.id, v_share, r.currency from public.booking_requests r where r.id = v_m.request_id;
  perform private.log_event(p_mission_id, 'started');
end;
$$;
revoke execute on function private.start_mission_core(uuid) from public, anon, authenticated;

create or replace function public.enter_dropoff_code(p_mission_id uuid, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_c public.mission_codes;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if not found or v_m.sitter_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if private.mission_without_codes(p_mission_id) then raise exception 'NO_CODES_FOR_SERVICE'; end if;
  if v_m.status <> 'confirmed' then raise exception 'INVALID_STATUS'; end if;
  select * into v_c from public.mission_codes where mission_id = p_mission_id for update;
  if v_c.dropoff_attempts >= 5 then return 'locked_out'; end if;
  if trim(p_code) <> v_c.dropoff_code then
    update public.mission_codes set dropoff_attempts = dropoff_attempts + 1 where mission_id = p_mission_id;
    return 'invalid';
  end if;
  perform private.start_mission_core(p_mission_id);
  return 'started';
end;
$$;

create or replace function public.generate_pickup_code(p_mission_id uuid, p_reason text default 'completed')
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_code text := private.random_code();
  v_reason text := p_reason;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if not found or v_m.sitter_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if private.mission_without_codes(p_mission_id) then raise exception 'NO_CODES_FOR_SERVICE'; end if;
  if v_m.status <> 'in_progress' then raise exception 'INVALID_STATUS'; end if;
  if current_date >= v_m.end_date then
    v_reason := 'completed';
  elsif v_reason not in ('early_owner', 'early_sitter') then
    raise exception 'EARLY_REASON_REQUIRED';
  end if;
  update public.mission_codes
    set pickup_code = v_code, pickup_reason = v_reason, pickup_generated_at = now(), pickup_attempts = 0
    where mission_id = p_mission_id;
  perform private.log_event(p_mission_id, 'pickup_code_generated', jsonb_build_object('reason', v_reason));
  return v_code;
end;
$$;

-- Visits and walks: the Pet Sitter starts the mission, from its first day.
create or replace function public.start_mission_now(p_mission_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if not found or v_m.sitter_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if not private.mission_without_codes(p_mission_id) then raise exception 'CODES_REQUIRED'; end if;
  if v_m.status <> 'confirmed' then raise exception 'INVALID_STATUS'; end if;
  if current_date < v_m.start_date then raise exception 'NOT_STARTED_YET'; end if;
  perform private.start_mission_core(p_mission_id);
  return 'started';
end;
$$;

-- Visits and walks: the Pet Sitter asks to end (from the last day, or earlier with a reason).
create or replace function public.request_mission_end(p_mission_id uuid, p_reason text default 'completed')
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_reason text := p_reason;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if not found or v_m.sitter_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if not private.mission_without_codes(p_mission_id) then raise exception 'CODES_REQUIRED'; end if;
  if v_m.status <> 'in_progress' then raise exception 'INVALID_STATUS'; end if;
  if v_m.finish_requested_at is not null then raise exception 'END_ALREADY_REQUESTED'; end if;
  if current_date >= v_m.end_date then
    v_reason := 'completed';
  elsif v_reason not in ('early_owner', 'early_sitter') then
    raise exception 'EARLY_REASON_REQUIRED';
  end if;
  update public.missions set finish_requested_at = now(), finish_reason = v_reason where id = p_mission_id;
  perform private.log_event(p_mission_id, 'end_requested', jsonb_build_object('reason', v_reason));
  return v_reason;
end;
$$;

-- Visits and walks: the Owner confirms the end (« Tout s'est bien passé »); the mission is settled.
create or replace function public.confirm_mission_end(p_mission_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if not found or v_m.owner_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if v_m.status <> 'in_progress' then raise exception 'INVALID_STATUS'; end if;
  if v_m.finish_requested_at is null then raise exception 'END_NOT_REQUESTED'; end if;
  perform private.settle_mission_end(p_mission_id, v_m.finish_reason);
  return 'completed';
end;
$$;

-- Without the Owner's answer, the mission ends by itself 48 hours after the Pet Sitter's request.
create or replace function private.auto_end_missions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m record;
  v_count integer := 0;
begin
  for v_m in
    select m.id, m.finish_reason from public.missions m
     where m.status = 'in_progress' and m.finish_requested_at is not null and m.finish_requested_at <= now() - interval '48 hours'
     for update of m skip locked
  loop
    perform private.settle_mission_end(v_m.id, v_m.finish_reason);
    perform private.log_event(v_m.id, 'auto_ended');
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke execute on function private.auto_end_missions() from public, anon, authenticated;

revoke all on function public.start_mission_now(uuid) from public, anon;
revoke all on function public.request_mission_end(uuid, text) from public, anon;
revoke all on function public.confirm_mission_end(uuid) from public, anon;
grant execute on function public.start_mission_now(uuid) to authenticated;
grant execute on function public.request_mission_end(uuid, text) to authenticated;
grant execute on function public.confirm_mission_end(uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('auto-end-missions', '23 * * * *', 'select private.auto_end_missions()');
  end if;
end $$;
