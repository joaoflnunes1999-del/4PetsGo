-- Geneva area first (founder's decision of 05/12/2026): members join from France and Switzerland, within 50 km of
-- Viry (74580, Haute-Savoie): Geneva, Annecy, Annemasse, Thonon, Nyon, Gland… The zone lives in private.app_settings
-- ('launch_zone': center and radius; null = no zone), so it can grow without a migration.
update public.pricing_config set open = (country in ('FR', 'CH'));
insert into private.app_settings (key, value) values ('launch_zone', '{"lat":46.123037,"lng":6.033171,"km":50}')
on conflict (key) do update set value = excluded.value;

-- Great-circle distance in km (haversine), like distanceKm in the app.
create or replace function private.distance_km(p_lat1 double precision, p_lng1 double precision, p_lat2 double precision, p_lng2 double precision)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select 2 * 6371 * asin(sqrt(
    power(sin(radians(p_lat2 - p_lat1) / 2), 2)
    + cos(radians(p_lat1)) * cos(radians(p_lat2)) * power(sin(radians(p_lng2 - p_lng1) / 2), 2)
  ));
$$;

create or replace function private.in_launch_zone(p_lat double precision, p_lng double precision)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  select value::jsonb into v from private.app_settings where key = 'launch_zone';
  if v is null or v = 'null'::jsonb then return true; end if;
  return private.distance_km((v ->> 'lat')::double precision, (v ->> 'lng')::double precision, p_lat, p_lng) <= (v ->> 'km')::double precision;
end;
$$;
grant execute on function private.in_launch_zone(double precision, double precision) to authenticated;

-- A Pet Sitter's public area (the only place the server keeps) must be in the zone when a member writes it.
create or replace function private.sitter_in_launch_zone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon')
     and (tg_op = 'INSERT' or new.lat is distinct from old.lat or new.lng is distinct from old.lng)
     and not private.in_launch_zone(new.lat, new.lng) then
    raise exception 'OUTSIDE_LAUNCH_ZONE';
  end if;
  return new;
end;
$$;

drop trigger if exists a05_launch_zone on public.sitter_profiles;
create trigger a05_launch_zone before insert or update of lat, lng on public.sitter_profiles
for each row execute function private.sitter_in_launch_zone();
