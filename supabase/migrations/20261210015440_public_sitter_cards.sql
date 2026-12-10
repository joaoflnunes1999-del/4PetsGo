-- Visitors' search from the site's postal-code form (founder's decision of 10/12/2026): anyone, without an account,
-- sees the Pet Sitters near a place with their first name, photo, town, rating, reviews and the Pro badge. Never their
-- level, Paw Points, exact position, handle, prices (negotiated per request) or any contact; booking needs an account.

drop function if exists public.public_sitter_cards(double precision, double precision, text);

create or replace function public.public_sitter_cards(p_lat double precision, p_lng double precision, p_service text default null)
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
  order by n.km, n.id
  limit 30;
end $$;

revoke execute on function public.public_sitter_cards(double precision, double precision, text) from public;
grant execute on function public.public_sitter_cards(double precision, double precision, text) to anon, authenticated;

-- The photos on those cards: a visitor may sign the avatar of a listed Pet Sitter (never a member's other files).
create or replace function public.is_listed_sitter(p_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sitter_profiles s join public.profiles p on p.id = s.id
    where s.id::text = p_id and p.deleted_at is null and p.role = 'sitter'
  );
$$;
revoke execute on function public.is_listed_sitter(text) from public;
grant execute on function public.is_listed_sitter(text) to anon;

create policy avatars_objects_read_public_sitters on storage.objects for select to anon
  using (bucket_id = 'avatars' and public.is_listed_sitter((storage.foldername(name))[1]));
