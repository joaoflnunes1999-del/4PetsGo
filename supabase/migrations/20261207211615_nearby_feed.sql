-- 4PetsGo — the photo feed by proximity (founder's decision of 07/12/2026): every new photo of a pet appears in the
-- feed of every member (Pet Sitter or Owner) within 30 km of the pet's owner, the member's own pets included, and
-- the pets a Pet Sitter follows wherever they are. An account sees only the photos posted from 24 h before its
-- creation onwards. The Owner's position was kept on the device only: the server now keeps an approximate zone,
-- rounded to 0.01° (about 1 km), never shown to anyone, only used to measure the 30 km.

create table public.member_areas (
  member_id uuid primary key references public.profiles (id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  updated_at timestamptz not null default now()
);
alter table public.member_areas enable row level security;

-- Only the member reads and writes their own zone; nobody else ever sees it (the feed RPC measures distances).
create policy member_areas_read_own on public.member_areas for select to authenticated
  using (member_id = (select auth.uid()));
create policy member_areas_insert_own on public.member_areas for insert to authenticated
  with check (member_id = (select auth.uid()));
create policy member_areas_update_own on public.member_areas for update to authenticated
  using (member_id = (select auth.uid())) with check (member_id = (select auth.uid()));
create policy member_areas_delete_own on public.member_areas for delete to authenticated
  using (member_id = (select auth.uid()));
grant select, insert, update, delete on public.member_areas to authenticated;
grant all on public.member_areas to service_role;

-- Rounded by the server whatever the app sends: the exact position never reaches the database.
create or replace function private.round_member_area()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.lat := round(new.lat::numeric, 2)::double precision;
  new.lng := round(new.lng::numeric, 2)::double precision;
  new.updated_at := now();
  return new;
end $$;
create trigger a00_round before insert or update on public.member_areas
  for each row execute function private.round_member_area();

insert into private.rate_limit_rules (bucket, max_hits, window_seconds) values ('member_area', 60, 3600)
on conflict (bucket) do nothing;
create trigger a01_rate_limit before insert on public.member_areas
  for each row execute function private.limit_member_inserts('member_area');

-- A member's point: their zone, else their public Pet Sitter area.
create or replace function private.member_point(p_member uuid, out lat double precision, out lng double precision)
language sql
stable
set search_path = ''
as $$
  select coalesce(a.lat, s.lat), coalesce(a.lng, s.lng)
  from (select p_member as id) m
  left join public.member_areas a on a.member_id = m.id
  left join public.sitter_profiles s on s.id = m.id;
$$;

-- The feed: newest first, `p_before` for the next page. Each row: the photo, its pet, the owner's username.
create or replace function public.nearby_feed(p_limit integer default 30, p_before timestamptz default null)
returns table (photo_id uuid, pet_id uuid, owner_id uuid, storage_path text, caption text, created_at timestamptz,
  pet_name text, species text, owner_handle text, main_photo_path text, followed boolean)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_since timestamptz;
  v_lat double precision;
  v_lng double precision;
begin
  if v_me is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select pr.created_at - interval '24 hours' into v_since from public.profiles pr where pr.id = v_me and pr.deleted_at is null;
  if v_since is null then return; end if;
  select mp.lat, mp.lng into v_lat, v_lng from private.member_point(v_me) mp;
  return query
    select ph.id, ph.pet_id, ph.owner_id, ph.storage_path, ph.caption, ph.created_at,
      pt.name, pt.species::text, pr.handle, mainph.storage_path,
      exists (select 1 from public.pet_follows f where f.follower_id = v_me and f.pet_id = ph.pet_id)
    from public.pet_photos ph
    join public.pets pt on pt.id = ph.pet_id
    join public.profiles pr on pr.id = ph.owner_id and pr.deleted_at is null
    left join public.pet_photos mainph on mainph.id = pt.main_photo_id
    left join lateral private.member_point(ph.owner_id) op on true
    where ph.created_at >= v_since
      and (p_before is null or ph.created_at < p_before)
      and (
        ph.owner_id = v_me
        or exists (select 1 from public.pet_follows f where f.follower_id = v_me and f.pet_id = ph.pet_id)
        or (v_lat is not null and op.lat is not null and private.distance_km(v_lat, v_lng, op.lat, op.lng) <= 30)
      )
    order by ph.created_at desc
    limit least(greatest(coalesce(p_limit, 30), 1), 60);
end $$;
revoke execute on function public.nearby_feed(integer, timestamptz) from anon, public;
grant execute on function public.nearby_feed(integer, timestamptz) to authenticated;

create index if not exists pet_photos_created_idx on public.pet_photos (created_at desc);

-- A closed account keeps no zone (personal data).
create or replace function private.drop_area_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.member_areas where member_id = new.id;
  return new;
end $$;
create trigger z30_drop_area after update of deleted_at on public.profiles
  for each row when (new.deleted_at is not null and old.deleted_at is null)
  execute function private.drop_area_on_close();
