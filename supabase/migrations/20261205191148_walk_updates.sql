-- Walk Update (plan approved by the founder on 05/12/2026): during a dog walk, the Pet Sitter sends the Owner a quick
-- report (needs, mood, other dogs, a photo, an optional comment) while the walk is still going on. One per walk of the
-- mission (« Passeio 1 de 3 »); it never blocks the end of the mission. Reward like the First Night Update
-- (⚠️ indicative values): 7 Paw Points, or 10 with a comment of more than 15 words. Home visits are unchanged.

create table public.walk_updates (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions (id) on delete cascade,
  sitter_id uuid references public.profiles (id) on delete set null,
  walk_index smallint not null check (walk_index between 1 and 31),
  pee boolean not null default false,
  poo boolean not null default false,
  mood text not null check (mood in ('calm', 'playful', 'pulls', 'tired')),
  dogs text not null check (dogs in ('fine', 'avoided', 'none')),
  comment text check (char_length(comment) <= 600),
  photo_path text check (private.is_safe_path(photo_path)),
  duration_min smallint check (duration_min between 0 and 600),
  reward integer not null,
  created_at timestamptz not null default now(),
  unique (mission_id, walk_index)
);
alter table public.walk_updates enable row level security;
create index walk_updates_sitter_idx on public.walk_updates (sitter_id);

-- Read by the two parties of the mission; written through the RPC only.
create policy walk_updates_read on public.walk_updates for select to authenticated
  using ((select private.is_mission_party(mission_id)));
grant select on public.walk_updates to authenticated;

create trigger a00_sanitize before insert or update on public.walk_updates
  for each row execute function private.sanitize_row('comment:multi');

create or replace function public.submit_walk_update(
  p_mission_id uuid, p_walk_index integer, p_pee boolean, p_poo boolean, p_mood text, p_dogs text,
  p_comment text default null, p_photo_path text default null, p_duration_min integer default null
)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_req public.booking_requests;
  v_words integer;
  v_points integer;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if not found or v_m.sitter_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  select * into v_req from public.booking_requests where id = v_m.request_id;
  if v_req.service <> 'dogWalking' then raise exception 'WALKS_ONLY'; end if;
  -- During the walk: the mission has started and the Pet Sitter has not ended it yet.
  if v_m.status <> 'in_progress' or v_m.finish_requested_at is not null then raise exception 'NOT_DURING_WALK'; end if;
  if p_walk_index is null or p_walk_index < 1 or p_walk_index > greatest(v_req.days, 1) then raise exception 'INVALID_WALK'; end if;
  if exists (select 1 from public.walk_updates where mission_id = p_mission_id and walk_index = p_walk_index) then
    raise exception 'WALK_ALREADY_SENT';
  end if;
  if p_photo_path is not null and (storage.foldername(p_photo_path))[1] <> p_mission_id::text then raise exception 'INVALID_PHOTO'; end if;

  -- Same reward as the First Night Update: base 5, or 8 with more than 15 words, +1 per answered question (2).
  v_words := case when trim(coalesce(p_comment, '')) = '' then 0
                  else coalesce(array_length(regexp_split_to_array(trim(p_comment), '\s+'), 1), 0) end;
  v_points := (case when v_words > 15 then 8 else 5 end) + 2;

  insert into public.walk_updates (mission_id, sitter_id, walk_index, pee, poo, mood, dogs, comment, photo_path, duration_min, reward)
  values (p_mission_id, v_m.sitter_id, p_walk_index, coalesce(p_pee, false), coalesce(p_poo, false), p_mood, p_dogs,
          nullif(trim(p_comment), ''), p_photo_path, p_duration_min, v_points);
  insert into public.paw_points_ledger (sitter_id, mission_id, points, reason)
  values (v_m.sitter_id, v_m.id, v_points, 'walk_update:' || p_walk_index);
  update public.sitter_profiles set paw_points = paw_points + v_points where id = v_m.sitter_id;
  perform private.log_event(p_mission_id, 'walk_update', jsonb_build_object('index', p_walk_index, 'reward', v_points));
  return v_points;
end;
$$;
revoke execute on function public.submit_walk_update(uuid, integer, boolean, boolean, text, text, text, text, integer) from anon, public;
grant execute on function public.submit_walk_update(uuid, integer, boolean, boolean, text, text, text, text, integer) to authenticated;

-- Live for the Owner (the chat already listens to the mission tables).
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'walk_updates') then
    alter publication supabase_realtime add table public.walk_updates;
  end if;
end $$;
