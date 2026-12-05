-- One e-mail, one account, everywhere: the session of a deleted account is refused for reads, writes and uploads.
create or replace function pg_temp.try(p_uid uuid, p_method text) returns text language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  perform set_config('request.method', p_method, true);
  perform set_config('request.headers', json_build_object('x-forwarded-for', '198.51.100.77')::text, true);
  perform public.check_request();
  return 'ok';
exception when others then
  return case when sqlerrm like '%ACCOUNT_DELETED%' then 'gone' else sqlerrm end;
end $$;
do $$
declare
  v_live uuid := '00000000-0000-0000-0000-0000000009a1';
  v_closed uuid := '00000000-0000-0000-0000-0000000009a2';
  v_vanished uuid := '00000000-0000-0000-0000-0000000009a3';
  v_admin uuid := '00000000-0000-0000-0000-0000000009a4';
begin
  insert into auth.users (id, email) values (v_live, 'live@test.local'), (v_closed, 'closed@test.local'), (v_admin, 'admin9t@test.local');
  insert into public.profiles (id, role, first_name, handle, country, city_id) values
    (v_live, 'owner', 'Live', 'Live9t', 'FR', 'paris'),
    (v_closed, 'owner', 'Closed', 'Closed9t', 'FR', 'paris');
  update public.profiles set deleted_at = now() where id = v_closed;

  assert pg_temp.try(v_live, 'GET') = 'ok' and pg_temp.try(v_live, 'POST') = 'ok', 'a living account reads and writes';
  assert pg_temp.try(v_admin, 'GET') = 'ok', 'an account without a profile (admin, sign-up in progress) is not deleted';
  assert pg_temp.try(v_closed, 'GET') = 'gone', 'closed account: reads refused';
  assert pg_temp.try(v_closed, 'POST') = 'gone', 'closed account: writes refused';
  assert pg_temp.try(v_vanished, 'GET') = 'gone', 'sign-in deleted (another browser kept its token): refused';
  assert pg_temp.try(v_vanished, 'PATCH') = 'gone', 'sign-in deleted: writes refused';

  -- Storage uploads: the same rule inside the policies.
  perform set_config('request.jwt.claims', json_build_object('sub', v_closed, 'role', 'authenticated')::text, true);
  assert not private.storage_quota_ok('pet-photos', 60, 600), 'closed account cannot upload';
  perform set_config('request.jwt.claims', json_build_object('sub', v_live, 'role', 'authenticated')::text, true);
  assert private.storage_quota_ok('pet-photos', 60, 600), 'living account uploads';

  -- The server is never concerned.
  perform set_config('request.jwt.claims', '{"role": "service_role"}', true);
  perform public.check_request();
  perform set_config('request.jwt.claims', '', true);
  raise notice 'deleted account: its sessions are refused everywhere (reads, writes, uploads), living accounts untouched';
end $$;
