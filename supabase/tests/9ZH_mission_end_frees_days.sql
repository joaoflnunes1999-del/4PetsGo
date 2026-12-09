-- A mission ended before its last day frees the days after (founder's request, 09/12/2026): a stay settled before it
-- began frees all its days; one ended on its 3rd day frees the rest. The sitter can then take those days again.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.book(p_start date, p_days int) returns uuid language plpgsql as $$
declare v_req text; v_m uuid;
begin
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000f001']::uuid[], 'boarding', p_start, p_days,
    array['00000000-0000-0000-0000-0000000000c1']::uuid[], 50000);
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  perform public.respond_to_offer(v_req, '00000000-0000-0000-0000-0000000000c1'::uuid, 'accept');
  select id into v_m from public.missions where request_id = v_req;
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  perform public.confirm_mission(v_m);
  reset role;
  return v_m;
end $$;
-- Drop-off then pick-up codes, as the two parties do in the chat.
create or replace function pg_temp.finish(p_m uuid) returns void language plpgsql as $$
declare v_code text; v_pick text;
begin
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  v_code := public.get_dropoff_code(p_m);
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  assert public.enter_dropoff_code(p_m, v_code) = 'started';
  v_pick := public.generate_pickup_code(p_m, 'early_owner');
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  assert public.enter_pickup_code(p_m, v_pick) = 'completed';
  reset role;
end $$;
do $$
declare
  v_sitter uuid := '00000000-0000-0000-0000-0000000000c1';
  d date := current_date + 300;
  v_m uuid;
begin
  -- Booked 5 days ahead: the days are taken.
  v_m := pg_temp.book(d, 5);
  assert (select count(*) from private.sitter_loads(v_sitter) l where l.day between d and d + 4) = 5, 'booked days taken';
  assert not private.sitter_free_on(v_sitter, d + 2, d + 3), 'not free while booked';
  -- Settled before it began (codes given early): every day is free again.
  perform pg_temp.finish(v_m);
  assert (select status from public.missions where id = v_m) = 'completed';
  assert (select count(*) from private.sitter_loads(v_sitter) l where l.day between d and d + 4) = 0, 'ended mission frees its days';
  assert private.sitter_free_on(v_sitter, d, d + 4), 'free again';
  -- The same days can be booked again.
  v_m := pg_temp.book(d + 1, 3);
  assert (select status from public.missions where id = v_m) = 'confirmed', 'days booked again';
  -- Cancelled: free as well.
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  perform public.cancel_mission(v_m, 'Changement de programme');
  reset role;
  assert (select count(*) from private.sitter_loads(v_sitter) l where l.day between d and d + 4) = 0, 'cancelled mission frees its days';
end $$;
