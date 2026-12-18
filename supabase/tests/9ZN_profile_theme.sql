-- Night mode: the member writes their own day / night choice; only the three values are accepted.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare v_ok boolean;
begin
  insert into auth.users (id) values ('00000000-0000-0000-0000-0000000ab7e1');
  perform pg_temp.act('00000000-0000-0000-0000-0000000ab7e1'); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country, handle) values ('00000000-0000-0000-0000-0000000ab7e1', 'owner', 'Nora', 'paris', 'FR', 'Nora2026');
  assert (select theme from public.profiles where id = '00000000-0000-0000-0000-0000000ab7e1') is null, 'never chosen by default';
  update public.profiles set theme = 'dark' where id = '00000000-0000-0000-0000-0000000ab7e1';
  assert (select theme from public.profiles where id = '00000000-0000-0000-0000-0000000ab7e1') = 'dark', 'own choice saved';
  begin
    update public.profiles set theme = 'sepia' where id = '00000000-0000-0000-0000-0000000ab7e1';
    v_ok := false;
  exception when check_violation then v_ok := true;
  end;
  assert v_ok, 'only auto, light or dark';
  reset role;
  raise notice 'profile theme: own choice, three values';
end $$;
