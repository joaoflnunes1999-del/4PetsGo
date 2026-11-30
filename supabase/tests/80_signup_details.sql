-- Sign-up: chosen username when free, private personal details, adult sitters.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare v_ok boolean; v_taken text;
begin
  select handle into v_taken from public.profiles where id = '00000000-0000-0000-0000-0000000000c1';
  insert into auth.users (id) values ('00000000-0000-0000-0000-00000000e101'), ('00000000-0000-0000-0000-00000000e102'), ('00000000-0000-0000-0000-00000000e103');

  -- Availability, whatever the case, before the account exists.
  set local role anon;
  assert public.handle_available('Zoe2026'), 'free name';
  assert not public.handle_available(upper(v_taken)), 'taken name, other case';
  assert not public.handle_available('1zoe'), 'bad format';
  reset role;

  -- A free chosen name is kept; a taken one is refused.
  perform pg_temp.act('00000000-0000-0000-0000-00000000e101'); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country, handle) values ('00000000-0000-0000-0000-00000000e101', 'sitter', 'Zoé', 'paris', 'FR', 'Zoe2026');
  reset role;
  assert (select handle from public.profiles where id = '00000000-0000-0000-0000-00000000e101') = 'Zoe2026', 'chosen name kept';
  perform pg_temp.act('00000000-0000-0000-0000-00000000e102'); set local role authenticated;
  begin
    insert into public.profiles (id, role, first_name, city_id, country, handle) values ('00000000-0000-0000-0000-00000000e102', 'sitter', 'Zoé', 'paris', 'FR', 'zoe2026');
    v_ok := false;
  exception when others then v_ok := sqlerrm = 'HANDLE_TAKEN';
  end;
  reset role;
  assert v_ok, 'taken name refused';

  -- Personal details: written and read by the member only; a sitter must be an adult.
  perform pg_temp.act('00000000-0000-0000-0000-00000000e101'); set local role authenticated;
  begin
    insert into public.personal_details (id, last_name, birth_date, phone) values ('00000000-0000-0000-0000-00000000e101', 'Martin', current_date - interval '17 years', '+33612345678');
    v_ok := false;
  exception when others then v_ok := sqlerrm = 'SITTER_TOO_YOUNG';
  end;
  assert v_ok, 'sitter under 18 refused';
  insert into public.personal_details (id, last_name, birth_date, phone) values ('00000000-0000-0000-0000-00000000e101', 'Martin', '1990-03-15', '+33612345678');
  assert (select count(*) from public.personal_details) = 1, 'own row visible';
  begin
    insert into public.personal_details (id, last_name, birth_date, phone) values ('00000000-0000-0000-0000-00000000e103', 'X', '1990-01-01', '+33612345678');
    v_ok := false;
  exception when others then v_ok := true;
  end;
  assert v_ok, 'cannot write someone else''s details';
  reset role;
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  assert (select count(*) from public.personal_details) = 0, 'other members see nothing';
  reset role;
  raise notice 'sign-up: chosen username kept when free (any case), personal details private, sitters 18+';
end $$;
