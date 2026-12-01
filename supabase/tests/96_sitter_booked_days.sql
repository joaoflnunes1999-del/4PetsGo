-- Booked days of Pet Sitters: locked requests and live missions, days only, signed-in members only.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare
  v_owner uuid := '00000000-0000-0000-0000-00000000f201';
  v_sitter uuid := '00000000-0000-0000-0000-00000000f202';
  v_n int;
begin
  insert into auth.users (id) values (v_owner), (v_sitter);
  insert into public.profiles (id, role, first_name, city_id, country) values (v_owner, 'owner', 'Anne', 'paris', 'FR'), (v_sitter, 'sitter', 'Paul', 'paris', 'FR');
  -- A request locked on the sitter for 3 days from tomorrow (no mission yet).
  insert into public.booking_requests (id, owner_id, service, start_date, days, country, currency, floor_cents, status, locked_sitter_id, locked_at)
    values ('4PG-BOOK22', v_owner, 'boarding', current_date + 1, 3, 'FR', 'EUR', 6000, 'locked', v_sitter, now());
  -- An open request does not count.
  insert into public.booking_requests (id, owner_id, service, start_date, days, country, currency, floor_cents)
    values ('4PG-OPEN22', v_owner, 'boarding', current_date + 10, 2, 'FR', 'EUR', 4000);

  perform pg_temp.act(v_owner::text); set local role authenticated;
  select count(*) into v_n from public.sitter_booked_days(array[v_sitter]);
  assert v_n = 3, format('3 booked days expected, got %s', v_n);
  assert (select min(day) from public.sitter_booked_days(array[v_sitter])) = current_date + 1, 'first booked day';
  reset role;

  -- Without an account: nothing.
  set local role anon;
  begin
    perform * from public.sitter_booked_days(array[v_sitter]);
    assert false, 'anon must not call it';
  exception when insufficient_privilege then null;
  end;
  reset role;
  raise notice 'sitter booked days: locked requests counted, open ones not, members only';
end $$;
