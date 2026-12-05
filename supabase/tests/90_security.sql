-- Security hardening: sanitization, rate limits on database writes, external API budgets.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

-- 1. Text cleaning rules.
do $$
begin
  assert private.clean_text(e'  Ju\u200Blie\u202E  ') = 'Julie', 'invisible and direction-override characters removed, trimmed';
  assert private.clean_text(e'Bonjour\u0007 <b>Inès</b><script>x()</script>') = 'Bonjour Inèsx()', 'controls and tags removed';
  assert private.clean_text('Je t''aime <3 et 2 < 5') = 'Je t''aime <3 et 2 < 5', '"<3" and comparisons kept';
  assert private.clean_text(e'a\n\tb   c') = 'a b c', 'single line: breaks and tabs become one space';
  assert private.clean_text(e'ligne 1  \r\n\r\n\r\n\r\nligne 2', true) = e'ligne 1\n\nligne 2', 'multi-line: breaks kept, at most one empty line';
  assert private.clean_text(e'Zoé') = e'Zoé', 'Unicode NFC';
  assert private.clean_jsonb('{"traits": [" <i>calme</i> "], "note\u200B": 3}'::jsonb) = '{"traits": ["calme"], "note": 3}'::jsonb, 'JSON strings and keys cleaned, numbers kept';
  assert private.is_safe_path('a1/f001/p1.jpg') and not private.is_safe_path('../secret') and not private.is_safe_path('/etc/passwd')
    and not private.is_safe_path('a//b'), 'file keys: relative, no "..", no empty segment';
  raise notice 'sanitization: invisible, control and direction characters, tags, spaces, NFC; JSON and file keys';
end $$;

-- 2. The database cleans what members write, whatever the client sends.
do $$
declare v_ok boolean; v_pet uuid;
begin
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  insert into public.pets (owner_id, name, species, breed_id, bio, personality)
  values ('00000000-0000-0000-0000-0000000000a1', e' Mi\u200Bnou<script>alert(1)</script> ', 'cat', 'cat-mixed',
          e'Très <b>câline</b>\u202E', '{"traits": ["<img src=x onerror=alert(1)>joueuse"]}')
  returning id into v_pet;
  begin
    insert into public.pets (owner_id, name, species, breed_id) values ('00000000-0000-0000-0000-0000000000a1', e'\u200B\u200B', 'cat', 'cat-mixed');
    v_ok := false;
  exception when check_violation then v_ok := true;
  end;
  begin
    insert into public.pet_photos (pet_id, storage_path) values (v_pet, '00000000-0000-0000-0000-0000000000a1/../../other/p.jpg');
    v_ok := v_ok and false;
  exception when check_violation then null;
  end;
  reset role;
  assert (select name from public.pets where id = v_pet) = 'Minoualert(1)', 'name cleaned';
  assert (select bio from public.pets where id = v_pet) = 'Très câline', 'bio cleaned';
  assert (select personality from public.pets where id = v_pet) = '{"traits": ["joueuse"]}'::jsonb, 'personality cleaned';
  assert v_ok, 'blank name and path traversal refused';
  delete from public.pets where id = v_pet;
  raise notice 'sanitization: applied by the database on insert (names, texts, JSON), blank names and "../" paths refused';
end $$;

-- 3. Rate limits on writes.
do $$
declare v_ok boolean; i int;
begin
  delete from private.rate_counters;
  update private.rate_limit_rules set max_hits = 2 where bucket = 'pet_create';
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  for i in 1..2 loop
    insert into public.pets (owner_id, name, species, breed_id) values ('00000000-0000-0000-0000-0000000000a1', 'Chat ' || i, 'cat', 'cat-mixed');
  end loop;
  begin
    insert into public.pets (owner_id, name, species, breed_id) values ('00000000-0000-0000-0000-0000000000a1', 'Chat 3', 'cat', 'cat-mixed');
    v_ok := false;
  exception when sqlstate 'PGRST' then v_ok := sqlerrm like '%RATE_LIMITED%';
  end;
  reset role;
  assert v_ok, 'third pet within the window refused with RATE_LIMITED (HTTP 429)';
  -- The server (no member) is never limited.
  perform set_config('request.jwt.claims', '', true);
  insert into public.pets (owner_id, name, species, breed_id) values ('00000000-0000-0000-0000-0000000000a1', 'Chat serveur', 'cat', 'cat-mixed');
  delete from public.pets where name like 'Chat %';
  raise notice 'rate limit: per-member insert limits (HTTP 429 once reached), never on the server';
end $$;

-- 4. Every Data API write passes through check_request (pgrst.db_pre_request).
do $$
declare v_ok boolean; i int;
begin
  delete from private.rate_counters;
  -- A living sign-in (9T: a deleted account's session is refused before anything else).
  insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a2', 'a2@test.local') on conflict do nothing;
  update private.rate_limit_rules set max_hits = 3 where bucket = 'api_write_user';
  update private.rate_limit_rules set max_hits = 2 where bucket = 'api_write_anon_ip';
  perform set_config('request.headers', '{"x-forwarded-for": "203.0.113.7, 10.0.0.1"}', true);
  perform set_config('request.method', 'GET', true);
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a2');
  for i in 1..10 loop perform public.check_request(); end loop; -- reads are not counted here
  perform set_config('request.method', 'POST', true);
  for i in 1..3 loop perform public.check_request(); end loop;
  begin
    perform public.check_request();
    v_ok := false;
  exception when sqlstate 'PGRST' then v_ok := sqlerrm like '%RATE_LIMITED%';
  end;
  assert v_ok, '4th write of the member in the minute refused';
  -- Visitors without an account: per IP address.
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  for i in 1..2 loop perform public.check_request(); end loop;
  begin
    perform public.check_request();
    v_ok := false;
  exception when sqlstate 'PGRST' then v_ok := sqlerrm like '%RATE_LIMITED%';
  end;
  assert v_ok, 'visitor writes limited per IP address';
  assert exists (select 1 from private.rate_counters where key = '203.0.113.7' and bucket = 'api_write_anon_ip'), 'client IP = first X-Forwarded-For hop';
  -- The service role (Edge Functions) is not limited by this gate.
  perform set_config('request.jwt.claims', '{"role": "service_role"}', true);
  for i in 1..10 loop perform public.check_request(); end loop;
  raise notice 'rate limit: every Data API write counted per member and per IP (db_pre_request); reads and the server untouched';
end $$;

-- 5. Username availability (public): limited per IP address.
do $$
declare v_ok boolean;
begin
  update private.rate_limit_rules set max_hits = 2 where bucket = 'handle_check';
  perform set_config('request.headers', '{"x-forwarded-for": "198.51.100.9"}', true);
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  perform public.handle_available('Zoe2030');
  perform public.handle_available('Zoe2031');
  begin
    perform public.handle_available('Zoe2032');
    v_ok := false;
  exception when sqlstate 'PGRST' then v_ok := sqlerrm like '%RATE_LIMITED%';
  end;
  reset role;
  assert v_ok, 'username checks limited per IP';
  raise notice 'rate limit: username availability checks limited per IP address';
end $$;

-- 6. External API budgets: service role only, per-member daily budget, global monthly budget.
do $$
declare v_ok boolean;
begin
  set local role authenticated;
  begin
    perform public.consume_api_budget('resend', '00000000-0000-0000-0000-0000000000a1', 1);
    v_ok := false;
  exception when insufficient_privilege then v_ok := true;
  end;
  reset role;
  assert v_ok, 'members cannot call the budget function';

  update private.api_budgets set per_member_per_day = 2, global_per_month = 3, per_member_per_minute = 100 where api = 'resend';
  set local role service_role;
  perform public.consume_api_budget('resend', '00000000-0000-0000-0000-0000000000a1', 1);
  perform public.consume_api_budget('resend', '00000000-0000-0000-0000-0000000000a1', 1);
  begin
    perform public.consume_api_budget('resend', '00000000-0000-0000-0000-0000000000a1', 1);
    v_ok := false;
  exception when sqlstate 'PGRST' then v_ok := sqlerrm like '%API_DAILY_LIMIT%';
  end;
  assert v_ok, 'member daily budget enforced';
  perform public.consume_api_budget('resend', '00000000-0000-0000-0000-0000000000a2', 1);
  begin
    perform public.consume_api_budget('resend', '00000000-0000-0000-0000-0000000000a2', 1);
    v_ok := false;
  exception when sqlstate 'PGRST' then v_ok := sqlerrm like '%API_BUDGET_EXHAUSTED%';
  end;
  assert v_ok, 'global monthly budget enforced';
  reset role;
  update private.api_budgets set per_member_per_minute = 1, per_member_per_day = 100, global_per_month = 1000 where api = 'stripe';
  set local role service_role;
  perform public.consume_api_budget('stripe', '00000000-0000-0000-0000-0000000000a1', 1);
  begin
    perform public.consume_api_budget('stripe', '00000000-0000-0000-0000-0000000000a1', 1);
    v_ok := false;
  exception when sqlstate 'PGRST' then v_ok := sqlerrm like '%RATE_LIMITED%';
  end;
  reset role;
  assert v_ok, 'per-minute API rate limit enforced';
  raise notice 'API budgets: service role only; per-member rate limit and daily budget, global monthly budget';
end $$;
