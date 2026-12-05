-- Minimum web app version: writes from an old tab (no tag, or an older build) are refused; reads, dev, native pass.
create or replace function pg_temp.try(p_info text) returns text language plpgsql as $$
begin
  perform set_config('request.headers', json_build_object('x-client-info', p_info, 'x-forwarded-for', '198.51.100.' || (floor(random() * 200) + 20)::int)::text, true);
  perform public.check_request();
  return 'ok';
exception when others then
  return case when sqlerrm like '%APP_OUTDATED%' then 'outdated' else sqlerrm end;
end $$;
do $$
begin
  -- 90_security lowers the write limits to test them: the normal values here.
  update private.rate_limit_rules set max_hits = 120 where bucket = 'api_write_user';
  update private.rate_limit_rules set max_hits = 300 where bucket = 'api_write_ip';
  -- A living account (9T: a deleted one is refused before the version is even looked at).
  insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000d9d1', 'version@test.local') on conflict do nothing;
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-00000000d9d1', 'role', 'authenticated')::text, true);
  perform set_config('request.method', 'POST', true);
  -- No minimum set (local tests, demo): nothing is refused.
  assert pg_temp.try('supabase-js/2.49.4') = 'ok', 'no minimum: old clients pass';
  insert into private.app_settings (key, value) values ('min_web_build', to_jsonb('20261202220000'::text));
  assert pg_temp.try('supabase-js/2.49.4') = 'outdated', 'old tab without the tag is refused';
  assert pg_temp.try('supabase-js; 4petsgo/20261202214355') = 'outdated', 'older build is refused';
  assert pg_temp.try('supabase-js; 4petsgo/20261202220000') = 'ok', 'current build passes';
  assert pg_temp.try('supabase-js; 4petsgo/20261203090000') = 'ok', 'newer build passes';
  assert pg_temp.try('supabase-js; 4petsgo/dev') = 'ok', 'development build passes';
  assert pg_temp.try('supabase-js; 4petsgo/native') = 'ok', 'iPhone app passes';
  perform set_config('request.method', 'GET', true);
  assert pg_temp.try('supabase-js/2.49.4') = 'ok', 'reads stay open';
  perform set_config('request.method', 'POST', true);
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  assert pg_temp.try('') = 'ok', 'the server is never concerned';
  delete from private.app_settings where key = 'min_web_build';
  raise notice 'min app version: old tabs cannot write, current/dev/native builds and reads pass';
end $$;
