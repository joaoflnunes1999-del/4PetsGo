-- The European Union and Switzerland are open (30/12/2026); Norway and the United Kingdom are closed.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

do $$
declare
  v_ch uuid := '00000000-0000-0000-0000-00000000f701';
  v_de uuid := '00000000-0000-0000-0000-00000000f702';
  v_ok boolean;
begin
  assert (select count(*) from public.pricing_config) = 30, '30 countries configured';
  assert (select count(*) from public.pricing_config where open) = 28, 'the EU and Switzerland open';
  assert not (select open from public.pricing_config where country = 'GB'), 'United Kingdom closed';
  assert not (select open from public.pricing_config where country = 'NO'), 'Norway closed';
  assert not exists (select 1 from private.app_settings where key = 'launch_zone'), 'no launch zone';
  assert to_regprocedure('private.place_open(text, double precision, double precision)') is null, 'zone check removed';
  assert (select min_daily_cents ->> 'cat' from public.pricing_config where country = 'DK') = '1510', 'Denmark price';
  assert (select min_daily_cents ->> 'dogXL' from public.pricing_config where country = 'IT') = '1370', 'Italy price';

  insert into auth.users (id) values (v_ch), (v_de);

  -- A Pet Sitter in Zurich, far from Geneva: accepted.
  perform pg_temp.act(v_ch::text); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country) values (v_ch, 'sitter', 'Lea', 'zurich', 'CH');
  insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes)
  values (v_ch, 30, 47.38, 8.54, array['dog'], array['dogSmall']);
  reset role;

  -- A closed country is still refused.
  update public.pricing_config set open = false where country = 'DE';
  perform pg_temp.act(v_de::text); set local role authenticated;
  begin
    insert into public.profiles (id, role, first_name, city_id, country) values (v_de, 'owner', 'Jonas', 'berlin', 'DE');
    v_ok := false;
  exception when others then
    v_ok := sqlerrm = 'COUNTRY_NOT_OPEN';
  end;
  reset role;
  update public.pricing_config set open = true where country = 'DE';
  assert v_ok, 'closed country refused';

  perform pg_temp.act(v_de::text); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country) values (v_de, 'owner', 'Jonas', 'berlin', 'DE');
  reset role;
  raise notice 'open countries: the EU and Switzerland, Zurich accepted, a closed country refused';
end $$;
