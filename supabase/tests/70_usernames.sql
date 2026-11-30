-- Usernames: generated at sign-up, unique whatever the case, never changed.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare v_h1 text; v_h2 text; v_ok boolean;
begin
  -- Fixture members already have one, built from their first name.
  assert (select handle from public.profiles where id = '00000000-0000-0000-0000-0000000000a1') ~ '^Alice[0-9]{2}$', 'Alice + 2 digits';
  assert private.handle_base('Zoé-Anne') = 'Zoeanne', 'accents and symbols removed, capitalised';

  -- Two members called Julie sign up without choosing a name: the server suggests two different ones.
  insert into auth.users (id) values ('00000000-0000-0000-0000-00000000d101'), ('00000000-0000-0000-0000-00000000d102');
  perform pg_temp.act('00000000-0000-0000-0000-00000000d101'); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country) values ('00000000-0000-0000-0000-00000000d101', 'owner', 'Julie', 'paris', 'FR');
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000d102'); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country) values ('00000000-0000-0000-0000-00000000d102', 'owner', 'Julie', 'paris', 'FR');
  reset role;
  select handle into v_h1 from public.profiles where id = '00000000-0000-0000-0000-00000000d101';
  select handle into v_h2 from public.profiles where id = '00000000-0000-0000-0000-00000000d102';
  assert v_h1 ~ '^Julie[0-9]{2}$' and v_h2 ~ '^Julie[0-9]{2}$', 'Julie + 2 digits';
  assert v_h1 <> v_h2, 'two members never share a name';

  -- The same name in other letter case is refused, even when the server sets it explicitly.
  insert into auth.users (id) values ('00000000-0000-0000-0000-00000000d103');
  begin
    insert into public.profiles (id, role, first_name, city_id, country, handle)
    values ('00000000-0000-0000-0000-00000000d103', 'owner', 'Julie', 'paris', 'FR', upper(v_h1));
    v_ok := false;
  exception when others then v_ok := sqlstate = '23505' or sqlerrm = 'HANDLE_TAKEN';
  end;
  assert v_ok, 'case-insensitive uniqueness';

  -- A member cannot change it.
  perform pg_temp.act('00000000-0000-0000-0000-00000000d101'); set local role authenticated;
  begin
    update public.profiles set handle = 'Julie00' where id = '00000000-0000-0000-0000-00000000d101';
    v_ok := false;
  exception when others then v_ok := sqlerrm = 'HANDLE_IMMUTABLE';
  end;
  reset role;
  assert v_ok, 'immutable';
  raise notice 'usernames: generated at sign-up (first name + 2 digits), unique whatever the case, never changed';
end $$;
