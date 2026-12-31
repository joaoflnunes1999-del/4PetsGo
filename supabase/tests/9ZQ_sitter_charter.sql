-- Charte du Pet Sitter: the member sends the version shown, the server dates the acceptance; no other version, no
-- going back, no hand-written date.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare s uuid := '00000000-0000-0000-0000-00000000c4a1'; v_ok boolean; v_at timestamptz;
begin
  insert into auth.users (id) values (s);
  perform pg_temp.act(s::text); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country, handle) values (s, 'sitter', 'Lou', 'paris', 'FR', 'Loucharte1');
  insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes, charter_accepted_at)
    values (s, 30, 48.86, 2.35, array['cat'], array['cat'], '2020-01-01');
  assert (select charter_version is null and charter_accepted_at is null from public.sitter_profiles where id = s), 'not accepted, date ignored';

  begin
    update public.sitter_profiles set charter_version = 9 where id = s; v_ok := false;
  exception when raise_exception then v_ok := sqlerrm = 'CHARTER_VERSION_INVALID';
  end;
  assert v_ok, 'only the current version';

  update public.sitter_profiles set charter_version = private.current_charter_version() where id = s;
  select charter_accepted_at into v_at from public.sitter_profiles where id = s;
  assert v_at > now() - interval '1 minute', 'dated by the server';

  update public.sitter_profiles set bio = 'Bonjour', charter_accepted_at = '2020-01-01' where id = s;
  assert (select charter_accepted_at from public.sitter_profiles where id = s) = v_at, 'date kept on other changes';

  begin
    update public.sitter_profiles set charter_version = null where id = s; v_ok := false;
  exception when raise_exception then v_ok := sqlerrm = 'CHARTER_VERSION_INVALID';
  end;
  assert v_ok, 'an acceptance is never withdrawn';
  reset role;

  -- Accepted at sign-up, in the same insert.
  insert into auth.users (id) values ('00000000-0000-0000-0000-00000000c4a2');
  perform pg_temp.act('00000000-0000-0000-0000-00000000c4a2'); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country, handle) values ('00000000-0000-0000-0000-00000000c4a2', 'sitter', 'Max', 'paris', 'FR', 'Maxcharte2');
  insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes, charter_version)
    values ('00000000-0000-0000-0000-00000000c4a2', 30, 48.86, 2.35, array['cat'], array['cat'], private.current_charter_version());
  assert (select charter_accepted_at is not null from public.sitter_profiles where id = '00000000-0000-0000-0000-00000000c4a2'), 'accepted at sign-up';
  reset role;
  raise notice 'sitter charter: current version only, dated by the server, never withdrawn';
end $$;
