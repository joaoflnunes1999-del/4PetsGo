-- 4PetsGo — stories of 24 hours and a profile of 6 photos (founder's decision of 07/12/2026, mock-ups approved the
-- same day). A pet photo is either:
--   * 'profile': kept on the pet's profile, at most 6 per pet (the main photo is one of them);
--   * 'story': shown 24 h in the feed, then erased from the server (file, thumbnail, likes) by `purge-stories`.
-- Every photo can carry a light thumbnail (`thumb_path`, about 30 KB) used by the feed and the grids; the full photo
-- loads only when opened. The feed now shows what is new: active stories and the profile photos and Pro showcase
-- photos of the last 24 h (and never anything older than 24 h before the account was created). Owner Club members'
-- pets carry the crown (`owner_club`). Mission photos (chat, First Night, Walk Update, trial night) are never touched.

alter table public.pet_photos
  add column kind text not null default 'profile' check (kind in ('profile', 'story')),
  add column expires_at timestamptz,
  add column thumb_path text check (thumb_path is null or private.is_safe_path(thumb_path));
alter table public.sitter_showcase_photos
  add column thumb_path text check (thumb_path is null or private.is_safe_path(thumb_path));
create index pet_photos_story_expiry_idx on public.pet_photos (expires_at) where kind = 'story';

-- Kind fixed at creation; a story lives 24 h; at most 6 profile photos per pet; a thumbnail sits next to its photo.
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
      new.expires_at := now() + interval '24 hours';
    else
      new.expires_at := null;
      -- (an upsert of a photo already there is not a new one)
      if not exists (select 1 from public.pet_photos p where p.id = new.id)
         and (select count(*) from public.pet_photos p where p.pet_id = new.pet_id and p.kind = 'profile') >= 6 then
        raise exception 'PROFILE_FULL';
      end if;
    end if;
  end if;
  if new.thumb_path is not null and split_part(new.thumb_path, '/', 1) <> split_part(new.storage_path, '/', 1) then
    raise exception 'INVALID_PHOTO';
  end if;
  return new;
end $$;
create trigger a20_photo_rules before insert or update on public.pet_photos
  for each row execute function private.pet_photo_rules();

-- A story is never a pet's main photo.
create or replace function private.main_photo_is_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.main_photo_id is not null and exists (
    select 1 from public.pet_photos p where p.id = new.main_photo_id and p.kind = 'story'
  ) then
    raise exception 'STORY_NOT_MAIN';
  end if;
  return new;
end $$;
create trigger a20_main_photo_profile before insert or update of main_photo_id on public.pets
  for each row execute function private.main_photo_is_profile();

-- An expired story is no longer readable (the purge erases it within the hour), except by its owner until then.
drop policy pet_photos_read_all on public.pet_photos;
create policy pet_photos_read on public.pet_photos for select to authenticated
  using (kind = 'profile' or expires_at > now() or owner_id = (select auth.uid()));

-- Files: the thumbnail is readable like its photo.
drop policy pet_photos_objects_read on storage.objects;
create policy pet_photos_objects_read on storage.objects for select to authenticated
  using (bucket_id = 'pet-photos' and exists (
    select 1 from public.pet_photos p where p.storage_path = name or p.thumb_path = name));
drop policy if exists showcase_objects_read on storage.objects;
create policy showcase_objects_read on storage.objects for select to authenticated
  using (bucket_id = 'showcase' and exists (
    select 1 from public.sitter_showcase_photos p where p.storage_path = name or p.thumb_path = name));

-- A photo and its thumbnail are two files: twice the uploads per hour as before.
alter policy pet_photos_objects_owner_write on storage.objects
  with check (bucket_id = 'pet-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
              and private.storage_quota_ok('pet-photos', 120, 600));
alter policy showcase_objects_write on storage.objects
  with check (bucket_id = 'showcase' and (storage.foldername(name))[1] = (select auth.uid())::text
              and private.is_pro((select auth.uid())) and private.storage_quota_ok('showcase', 60, 30));

-- Public counts: the profile's photos (stories come and go).
create or replace function public.pet_public_counts(p_pet uuid)
returns table (photos integer, followers integer, likes integer)
language sql
volatile
security definer
set search_path = ''
as $$
  select
    (select count(*)::integer from public.pet_photos ph where ph.pet_id = p_pet and ph.kind = 'profile'),
    (select count(*)::integer from public.pet_follows f where f.pet_id = p_pet),
    (select count(*)::integer from public.photo_likes l join public.pet_photos ph on ph.id = l.photo_id where ph.pet_id = p_pet)
  where (select auth.uid()) is not null;
$$;

-- The feed: what is new (active stories, profile and Pro showcase photos of the last 24 h), within 30 km, one's
-- own pets and followed pets; never older than 24 h before the account. `photo_kind` 'story' | 'profile' | 'showcase'.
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
  v_since timestamptz;
  v_role text;
  v_lat double precision;
  v_lng double precision;
  v_limit integer := least(greatest(coalesce(p_limit, 30), 1), 60);
begin
  if v_me is null then raise exception 'NOT_AUTHENTICATED'; end if;
  -- The last 24 h only (this also covers « nothing older than 24 h before the account »).
  select now() - interval '24 hours', pr.role::text into v_since, v_role
    from public.profiles pr where pr.id = v_me and pr.deleted_at is null;
  if v_since is null then return; end if;
  select mp.lat, mp.lng into v_lat, v_lng from private.member_point(v_me) mp;
  return query
    select * from (
      select ph.id, ph.pet_id, ph.owner_id, ph.storage_path, ph.caption, ph.created_at,
        pt.name, pt.species::text, pr.handle, coalesce(mainph.thumb_path, mainph.storage_path),
        exists (select 1 from public.pet_follows f where f.follower_id = v_me and f.pet_id = ph.pet_id),
        'pet'::text, null::text, ph.thumb_path, ph.kind, ph.expires_at, coalesce(pr.club_until > now(), false)
      from public.pet_photos ph
      join public.pets pt on pt.id = ph.pet_id
      join public.profiles pr on pr.id = ph.owner_id and pr.deleted_at is null
      left join public.pet_photos mainph on mainph.id = pt.main_photo_id
      left join lateral private.member_point(ph.owner_id) op on true
      where ph.created_at >= v_since
        and (ph.kind = 'profile' or ph.expires_at > now())
        and (p_before is null or ph.created_at < p_before)
        and (
          ph.owner_id = v_me
          or exists (select 1 from public.pet_follows f where f.follower_id = v_me and f.pet_id = ph.pet_id)
          or (v_lat is not null and op.lat is not null and private.distance_km(v_lat, v_lng, op.lat, op.lng) <= 30)
        )
      union all
      -- Owners only: the new showcase photos of the Pet Sitters Pro within 30 km.
      select sp.id, null::uuid, sp.sitter_id, sp.storage_path, sp.caption, sp.created_at,
        pr.first_name, null::text, pr.handle, null::text, false, 'sitter'::text, pr.avatar_path,
        sp.thumb_path, 'showcase'::text, null::timestamptz, false
      from public.sitter_showcase_photos sp
      join public.sitter_profiles s on s.id = sp.sitter_id
      join public.profiles pr on pr.id = sp.sitter_id and pr.deleted_at is null
      where v_role = 'owner'
        and v_lat is not null
        and private.is_pro(sp.sitter_id)
        and sp.created_at >= v_since
        and (p_before is null or sp.created_at < p_before)
        and private.distance_km(v_lat, v_lng, s.lat, s.lng) <= 30
    ) rows
    order by 6 desc
    limit v_limit;
end $$;
revoke execute on function public.nearby_feed(integer, timestamptz) from anon, public;
grant execute on function public.nearby_feed(integer, timestamptz) to authenticated;

-- The purge (Edge Function `purge-stories`, service role only): expired stories, then their rows go.
create or replace function public.stories_to_purge(p_limit integer default 200)
returns table (id uuid, storage_path text, thumb_path text)
language sql
volatile
security definer
set search_path = ''
as $$
  select p.id, p.storage_path, p.thumb_path from public.pet_photos p
  where p.kind = 'story' and p.expires_at <= now()
  order by p.expires_at
  limit least(greatest(coalesce(p_limit, 200), 1), 500);
$$;
create or replace function public.stories_purged(p_ids uuid[])
returns integer
language sql
volatile
security definer
set search_path = ''
as $$
  with gone as (
    delete from public.pet_photos p where p.id = any(p_ids) and p.kind = 'story' and p.expires_at <= now() returning 1
  ) select count(*)::integer from gone;
$$;
create or replace function public.stories_cron_secret_ok(p_secret text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_ok boolean := false;
begin
  if to_regclass('vault.decrypted_secrets') is not null and coalesce(p_secret, '') <> '' then
    execute 'select exists (select 1 from vault.decrypted_secrets where name = $1 and decrypted_secret = $2)'
      into v_ok using 'stories_cron', p_secret;
  end if;
  return v_ok;
end $$;
do $$
declare f text;
begin
  foreach f in array array['public.stories_to_purge(integer)', 'public.stories_purged(uuid[])', 'public.stories_cron_secret_ok(text)'] loop
    execute format('revoke execute on function %s from anon, authenticated, public', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- Every hour (only on the Supabase project, where pg_net, Vault and pg_cron exist; skipped by the local tests).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net')
     and to_regclass('vault.secrets') is not null
     and exists (select 1 from pg_extension where extname = 'pg_cron') then
    create extension if not exists pg_net;
    if not exists (select 1 from vault.secrets where name = 'stories_cron') then
      perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'stories_cron', 'Header x-cron-secret of the purge-stories cron');
    end if;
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
      where exists (select 1 from public.pet_photos where kind = 'story' and expires_at <= now());
    $cron$);
  end if;
end $$;
