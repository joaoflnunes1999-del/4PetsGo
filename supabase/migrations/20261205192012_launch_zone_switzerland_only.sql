-- Correction of the founder (05/12/2026): all of France is open; the 50 km zone around Viry only limits Switzerland
-- (Geneva, Nyon, Gland…), because the founder lives at the border. 'launch_zone' now names the countries it limits.
update private.app_settings
set value = '{"lat":46.123037,"lng":6.033171,"km":50,"countries":["CH"]}'
where key = 'launch_zone';

-- Is this place open to members of this country? Countries outside the zone's list are open everywhere.
create or replace function private.place_open(p_country text, p_lat double precision, p_lng double precision)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  select value into v from private.app_settings where key = 'launch_zone';
  if v is null or v = 'null'::jsonb then return true; end if;
  if not coalesce(v -> 'countries' ? p_country, true) then return true; end if;
  return private.distance_km((v ->> 'lat')::double precision, (v ->> 'lng')::double precision, p_lat, p_lng) <= (v ->> 'km')::double precision;
end;
$$;
grant execute on function private.place_open(text, double precision, double precision) to authenticated;

create or replace function private.sitter_in_launch_zone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon')
     and (tg_op = 'INSERT' or new.lat is distinct from old.lat or new.lng is distinct from old.lng)
     and not private.place_open((select p.country from public.profiles p where p.id = new.id), new.lat, new.lng) then
    raise exception 'OUTSIDE_LAUNCH_ZONE';
  end if;
  return new;
end;
$$;
