-- 4PetsGo — the photos of the Pet Sitters Pro in the Owners' feed (founder's request of 07/12/2026): an Owner also
-- sees the « Ma vitrine » photos of every Pet Sitter Pro within 30 km (their public area), from 24 h before the
-- Owner's account was created, like the pets' photos. Only while the Pet Sitter is Pro (as the showcase itself).
-- Each row now says what it is: `kind` 'pet' (a pet's photo) or 'sitter' (a Pet Sitter Pro's showcase photo, with
-- the Pet Sitter's avatar). The app shown in production does not call this function yet: its result can change.

drop function if exists public.nearby_feed(integer, timestamptz);
create function public.nearby_feed(p_limit integer default 30, p_before timestamptz default null)
returns table (photo_id uuid, pet_id uuid, owner_id uuid, storage_path text, caption text, created_at timestamptz,
  pet_name text, species text, owner_handle text, main_photo_path text, followed boolean, kind text, avatar_path text)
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
  select pr.created_at - interval '24 hours', pr.role::text into v_since, v_role
    from public.profiles pr where pr.id = v_me and pr.deleted_at is null;
  if v_since is null then return; end if;
  select mp.lat, mp.lng into v_lat, v_lng from private.member_point(v_me) mp;
  return query
    select * from (
      select ph.id, ph.pet_id, ph.owner_id, ph.storage_path, ph.caption, ph.created_at,
        pt.name, pt.species::text, pr.handle, mainph.storage_path,
        exists (select 1 from public.pet_follows f where f.follower_id = v_me and f.pet_id = ph.pet_id),
        'pet'::text, null::text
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
      union all
      -- Owners only: the showcase photos of the Pet Sitters Pro within 30 km.
      select sp.id, null::uuid, sp.sitter_id, sp.storage_path, sp.caption, sp.created_at,
        pr.first_name, null::text, pr.handle, null::text, false, 'sitter'::text, pr.avatar_path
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

create index if not exists sitter_showcase_photos_created_idx on public.sitter_showcase_photos (created_at desc);
