-- France first (05/12/2026), Portugal too (12/12/2026): only open countries can welcome new members; the others stay configured.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

do $$
declare
  v_fr uuid := '00000000-0000-0000-0000-00000000f701';
  v_de uuid := '00000000-0000-0000-0000-00000000f702';
  v_ok boolean;
begin
  -- Back to the launch setting (scripts/db-test.sh opened every country, without a zone, for the older tests).
  update public.pricing_config set open = (country in ('FR', 'PT', 'CH'));
  update private.app_settings set value = '{"lat":46.123037,"lng":6.033171,"km":50,"countries":["CH"]}' where key = 'launch_zone';
  assert (select count(*) from public.pricing_config where open) = 3, 'France, Portugal and Switzerland open';
  assert (select open from public.pricing_config where country = 'FR'), 'France open';
  assert (select open from public.pricing_config where country = 'PT'), 'Portugal open';
  assert (select open from public.pricing_config where country = 'CH'), 'Switzerland open';
  assert not (select open from public.pricing_config where country = 'DE'), 'Germany closed';
  -- All of France and Portugal; in Switzerland, 50 km around Viry only.
  assert private.place_open('FR', 48.8566, 2.3522), 'Paris in';
  assert private.place_open('FR', 43.2965, 5.3698), 'Marseille in';
  assert private.place_open('PT', 38.7223, -9.1393), 'Lisbon in';
  assert private.place_open('PT', 37.0194, -7.9322), 'Faro in';
  assert private.place_open('CH', 46.2044, 6.1432), 'Geneva in';
  assert private.place_open('CH', 46.4206, 6.2705), 'Gland in';
  assert not private.place_open('CH', 46.5197, 6.6323), 'Lausanne out';
  assert not private.place_open('CH', 47.3769, 8.5417), 'Zurich out';
  assert (select count(*) from public.pricing_config) = 30, 'other countries still configured';

  insert into auth.users (id) values (v_fr), (v_de);

  -- A member joins from France.
  perform pg_temp.act(v_fr::text); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country) values (v_fr, 'owner', 'Léa', 'paris', 'FR');
  reset role;

  -- From Germany: refused.
  perform pg_temp.act(v_de::text); set local role authenticated;
  begin
    insert into public.profiles (id, role, first_name, city_id, country) values (v_de, 'owner', 'Jonas', 'berlin', 'DE');
    v_ok := false;
  exception when others then
    v_ok := sqlerrm = 'COUNTRY_NOT_OPEN';
  end;
  reset role;
  assert v_ok, 'closed country refused';

  -- Moving a French profile to Germany: refused; a change that keeps France is fine.
  perform pg_temp.act(v_fr::text); set local role authenticated;
  begin
    update public.profiles set country = 'DE', city_id = 'berlin' where id = v_fr;
    v_ok := false;
  exception when others then
    v_ok := sqlerrm = 'COUNTRY_NOT_OPEN';
  end;
  update public.profiles set first_name = 'Léa M.' where id = v_fr;
  reset role;
  assert v_ok, 'move to a closed country refused';

  -- A Swiss Pet Sitter's area: Gland yes, Lausanne no (as the server, this member moves to Switzerland first).
  update public.profiles set country = 'CH', city_id = 'geneve' where id = v_fr;
  perform pg_temp.act(v_fr::text); set local role authenticated;
  begin
    insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes)
    values (v_fr, 30, 46.52, 6.63, array['dog'], array['dogSmall']);
    v_ok := false;
  exception when others then
    v_ok := sqlerrm = 'OUTSIDE_LAUNCH_ZONE';
  end;
  assert v_ok, 'Lausanne refused for a Pet Sitter';
  reset role;
  update public.profiles set role = 'sitter' where id = v_fr; -- as the server: this member becomes a Pet Sitter
  perform pg_temp.act(v_fr::text); set local role authenticated;
  insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes)
  values (v_fr, 30, 46.42, 6.27, array['dog'], array['dogSmall']);
  reset role;

  -- The server can still do anything (support, tests, a later reopening).
  insert into public.profiles (id, role, first_name, city_id, country) values (v_de, 'owner', 'Jonas', 'berlin', 'DE');
  update public.pricing_config set open = true where country = 'DE';
  assert (select open from public.pricing_config where country = 'DE'), 'reopening is one line';
  update public.pricing_config set open = false where country = 'DE';
  raise notice 'launch area: all of France, Switzerland within 50 km of Viry, the others configured';
end $$;
