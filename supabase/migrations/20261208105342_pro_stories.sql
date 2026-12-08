-- 4PetsGo — stories and shared photos for the Pet Sitters Pro only (founder's decision of 08/12/2026, mock-ups
-- approved the same day): Pet Sitters Pro promote their work. Owners keep the 6 profile photos of each pet (and
-- their profile photo) but no longer publish stories; their stories already online are taken off now (the purge
-- erases their files within the hour). The feed of every member, Owners and Pet Sitters, shows only Pro content
-- within 30 km: live stories and the new « Ma vitrine » photos of the last 24 h. Members like Pro photos too.
--   * `sitter_showcase_photos.kind`: 'showcase' (the gallery, 12 at most) or 'story' (24 h, then erased by
--     `purge-stories`, 10 live at most); only while Pro, like the gallery.
--   * `showcase_likes`: one like per member and per Pro photo, each only for oneself (rate limit `photo_like`).

-- 1. Owners' stories: none new, those online go now.
create or replace function private.pet_photo_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    -- Members cannot change a photo's kind or a story's expiry (the server can).
    if current_user in ('authenticated', 'anon') then
      new.kind := old.kind;
      new.expires_at := old.expires_at;
    end if;
  else
    if new.kind = 'story' then
      -- Stories are for the Pet Sitters Pro only (08/12/2026).
      raise exception 'STORIES_PRO_ONLY';
    end if;
    new.expires_at := null;
    -- (an upsert of a photo already there is not a new one)
    if not exists (select 1 from public.pet_photos p where p.id = new.id)
       and (select count(*) from public.pet_photos p where p.pet_id = new.pet_id and p.kind = 'profile') >= 6 then
      raise exception 'PROFILE_FULL';
    end if;
  end if;
  if new.thumb_path is not null and split_part(new.thumb_path, '/', 1) <> split_part(new.storage_path, '/', 1) then
    raise exception 'INVALID_PHOTO';
  end if;
  return new;
end $$;
update public.pet_photos set expires_at = now() where kind = 'story' and expires_at > now();

-- 2. Pro stories in « Ma vitrine ».
alter table public.sitter_showcase_photos
  add column kind text not null default 'showcase' check (kind in ('showcase', 'story')),
  add column expires_at timestamptz;
create index sitter_showcase_story_expiry_idx on public.sitter_showcase_photos (expires_at) where kind = 'story';

create or replace function private.check_showcase_photo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_safe_path(new.storage_path) or split_part(new.storage_path, '/', 1) <> new.sitter_id::text then
    raise exception 'INVALID_PHOTO';
  end if;
  if new.thumb_path is not null and split_part(new.thumb_path, '/', 1) <> new.sitter_id::text then
    raise exception 'INVALID_PHOTO';
  end if;
  if tg_op = 'UPDATE' then
    if current_user in ('authenticated', 'anon') then
      new.kind := old.kind;
      new.expires_at := old.expires_at;
    end if;
  elsif new.kind = 'story' then
    new.expires_at := now() + interval '24 hours';
    if (select count(*) from public.sitter_showcase_photos p
        where p.sitter_id = new.sitter_id and p.kind = 'story' and p.expires_at > now()) >= 10 then
      raise exception 'STORIES_FULL';
    end if;
  else
    new.expires_at := null;
    if (select count(*) from public.sitter_showcase_photos p where p.sitter_id = new.sitter_id and p.kind = 'showcase') >= 12 then
      raise exception 'SHOWCASE_FULL';
    end if;
  end if;
  return new;
end;
$$;

-- An expired story is no longer readable by others (the purge erases it within the hour).
drop policy showcase_read on public.sitter_showcase_photos;
create policy showcase_read on public.sitter_showcase_photos for select to authenticated
  using (sitter_id = (select auth.uid())
         or (private.is_pro(sitter_id) and (kind = 'showcase' or expires_at > now())));

-- Files: 12 gallery photos and 10 stories, each with its thumbnail.
alter policy showcase_objects_write on storage.objects
  with check (bucket_id = 'showcase' and (storage.foldername(name))[1] = (select auth.uid())::text
              and private.is_pro((select auth.uid())) and private.storage_quota_ok('showcase', 60, 60));

-- 3. Likes on Pro photos.
create table public.showcase_likes (
  photo_id uuid not null references public.sitter_showcase_photos (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (photo_id, member_id)
);
create index showcase_likes_member_idx on public.showcase_likes (member_id);
alter table public.showcase_likes enable row level security;
create policy showcase_likes_read on public.showcase_likes for select to authenticated using (true);
create policy showcase_likes_insert_self on public.showcase_likes for insert to authenticated
  with check (member_id = (select auth.uid())
              and exists (select 1 from public.sitter_showcase_photos p where p.id = photo_id));
create policy showcase_likes_delete_self on public.showcase_likes for delete to authenticated
  using (member_id = (select auth.uid()));
grant select, insert, delete on public.showcase_likes to authenticated;
grant all on public.showcase_likes to service_role;
create trigger a01_rate_limit before insert on public.showcase_likes
  for each row execute function private.limit_member_inserts('photo_like');

-- 4. The feed: only Pro content within 30 km (and one's own), for everyone.
drop function if exists public.nearby_feed(integer, timestamptz);
create function public.nearby_feed(p_limit integer default 30, p_before timestamptz default null)
returns table (photo_id uuid, pet_id uuid, owner_id uuid, storage_path text, caption text, created_at timestamptz,
  pet_name text, species text, owner_handle text, main_photo_path text, followed boolean, kind text, avatar_path text,
  thumb_path text, photo_kind text, expires_at timestamptz, owner_club boolean)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_lat double precision;
  v_lng double precision;
  v_limit integer := least(greatest(coalesce(p_limit, 30), 1), 60);
begin
  if v_me is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not exists (select 1 from public.profiles pr where pr.id = v_me and pr.deleted_at is null) then return; end if;
  select mp.lat, mp.lng into v_lat, v_lng from private.member_point(v_me) mp;
  return query
    select sp.id, null::uuid, sp.sitter_id, sp.storage_path, sp.caption, sp.created_at,
      pr.first_name, null::text, pr.handle, null::text, false, 'sitter'::text, pr.avatar_path,
      sp.thumb_path, sp.kind, sp.expires_at, false
    from public.sitter_showcase_photos sp
    join public.sitter_profiles s on s.id = sp.sitter_id
    join public.profiles pr on pr.id = sp.sitter_id and pr.deleted_at is null
    where private.is_pro(sp.sitter_id)
      and (case when sp.kind = 'story' then sp.expires_at > now() else sp.created_at >= now() - interval '24 hours' end)
      and (p_before is null or sp.created_at < p_before)
      and (sp.sitter_id = v_me
           or (v_lat is not null and private.distance_km(v_lat, v_lng, s.lat, s.lng) <= 30))
    order by sp.created_at desc
    limit v_limit;
end $$;
revoke execute on function public.nearby_feed(integer, timestamptz) from anon, public;
grant execute on function public.nearby_feed(integer, timestamptz) to authenticated;

-- 5. The purge: expired stories of both kinds, with their bucket.
drop function if exists public.stories_to_purge(integer);
create function public.stories_to_purge(p_limit integer default 200)
returns table (id uuid, storage_path text, thumb_path text, bucket text)
language sql
volatile
security definer
set search_path = ''
as $$
  select * from (
    select p.id, p.storage_path, p.thumb_path, 'pet-photos'::text from public.pet_photos p
    where p.kind = 'story' and p.expires_at <= now()
    union all
    select s.id, s.storage_path, s.thumb_path, 'showcase'::text from public.sitter_showcase_photos s
    where s.kind = 'story' and s.expires_at <= now()
  ) x
  limit least(greatest(coalesce(p_limit, 200), 1), 500);
$$;
create or replace function public.stories_purged(p_ids uuid[])
returns integer
language sql
volatile
security definer
set search_path = ''
as $$
  with a as (
    delete from public.pet_photos p where p.id = any(p_ids) and p.kind = 'story' and p.expires_at <= now() returning 1
  ), b as (
    delete from public.sitter_showcase_photos s where s.id = any(p_ids) and s.kind = 'story' and s.expires_at <= now() returning 1
  ) select ((select count(*) from a) + (select count(*) from b))::integer;
$$;
do $$
declare f text;
begin
  foreach f in array array['public.stories_to_purge(integer)', 'public.stories_purged(uuid[])'] loop
    execute format('revoke execute on function %s from anon, authenticated, public', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.schedule('purge-stories', '17 * * * *', $cron$
      select net.http_post(
        url := 'https://utrtyceyxghbrfiiprvp.supabase.co/functions/v1/purge-stories',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'stories_cron')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 60000
      )
      where exists (select 1 from public.pet_photos where kind = 'story' and expires_at <= now())
         or exists (select 1 from public.sitter_showcase_photos where kind = 'story' and expires_at <= now());
    $cron$);
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.showcase_likes;
  end if;
end;
$$;
