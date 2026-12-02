-- Mission chat on the server for both parties (phase 2, block 3; founder's request, 02/12/2026: the Pet Sitter
-- needs the chat once the mission is confirmed, to type the hand-over codes).
--  * Read receipts like WhatsApp: two grey ticks once sent, two blue ticks once the other party has read it.
--    Each party's last reading time per mission, written only through mark_mission_read().
--  * The Pet Sitter can read back the pick-up code they generated (another device, a reload).
--  * Missions, messages, events, First Night Update, reviews and reads are broadcast by Realtime (same RLS).
create table public.mission_reads (
  mission_id uuid not null references public.missions (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (mission_id, member_id)
);
alter table public.mission_reads enable row level security;
create policy mission_reads_read on public.mission_reads for select to authenticated
  using ((select private.is_mission_party(mission_id)));
grant select on public.mission_reads to authenticated;

create or replace function public.mark_mission_read(p_mission_id uuid)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not exists (select 1 from public.missions m where m.id = p_mission_id and v_uid in (m.owner_id, m.sitter_id)) then
    raise exception 'FORBIDDEN';
  end if;
  insert into public.mission_reads (mission_id, member_id, read_at) values (p_mission_id, v_uid, now())
  on conflict (mission_id, member_id) do update set read_at = greatest(public.mission_reads.read_at, excluded.read_at);
  return now();
end;
$$;
revoke all on function public.mark_mission_read(uuid) from public, anon;
grant execute on function public.mark_mission_read(uuid) to authenticated;

create or replace function public.get_pickup_code(p_mission_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
begin
  select * into v_m from public.missions where id = p_mission_id;
  if not found or v_m.sitter_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if v_m.status <> 'in_progress' then return null; end if;
  return (select pickup_code from public.mission_codes where mission_id = p_mission_id);
end;
$$;
revoke all on function public.get_pickup_code(uuid) from public, anon;
grant execute on function public.get_pickup_code(uuid) to authenticated;

-- get_dropoff_code is called by the app through the API: VOLATILE so check_request can count it (see
-- booked_days_volatile).
alter function public.get_dropoff_code(uuid) volatile;

do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['missions', 'messages', 'mission_events', 'first_night_reports', 'reviews', 'mission_reads'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
