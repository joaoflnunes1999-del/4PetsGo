-- France first (05/12/2026): only open countries can welcome new members; the others stay configured.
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
  -- Back to the launch setting (scripts/db-test.sh opened every country for the older tests).
  update public.pricing_config set open = (country = 'FR');
  assert (select count(*) from public.pricing_config where open) = 1, 'one open country';
  assert (select open from public.pricing_config where country = 'FR'), 'France open';
  assert not (select open from public.pricing_config where country = 'CH'), 'Switzerland closed';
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

  -- Moving a French profile to Switzerland: refused; a change that keeps France is fine.
  perform pg_temp.act(v_fr::text); set local role authenticated;
  begin
    update public.profiles set country = 'CH', city_id = 'geneve' where id = v_fr;
    v_ok := false;
  exception when others then
    v_ok := sqlerrm = 'COUNTRY_NOT_OPEN';
  end;
  update public.profiles set first_name = 'Léa M.' where id = v_fr;
  reset role;
  assert v_ok, 'move to a closed country refused';

  -- The server can still do anything (support, tests, a later reopening).
  insert into public.profiles (id, role, first_name, city_id, country) values (v_de, 'owner', 'Jonas', 'berlin', 'DE');
  update public.pricing_config set open = true where country = 'DE';
  assert (select open from public.pricing_config where country = 'DE'), 'reopening is one line';
  update public.pricing_config set open = false where country = 'DE';
  raise notice 'open countries: France only for new members, the others configured, reopened in one line';
end $$;
