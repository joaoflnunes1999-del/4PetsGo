-- Home visits and walks: no codes; the Pet Sitter starts and asks to end, the Owner confirms (or 24 h pass).
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare
  v_owner text := '00000000-0000-0000-0000-0000000000a1';
  v_sitter text := '00000000-0000-0000-0000-0000000000c1';
  v_req text; v_m uuid; v_req2 text; v_m2 uuid;
begin
  -- The Pet Sitter offers visits and walks too (inserted as the server, rolled back with the test).
  insert into public.sitter_services (sitter_id, type, daily_rates) values (v_sitter::uuid, 'homeVisits', '{"dogLarge":2400}') on conflict do nothing;
  insert into public.sitter_services (sitter_id, type, walk_price_cents) values (v_sitter::uuid, 'dogWalking', 1500) on conflict do nothing;
  -- A home visit starting today.
  perform pg_temp.act(v_owner); set local role authenticated;
  v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000f001']::uuid[], 'homeVisits', current_date + 191, 2,
    array[v_sitter]::uuid[], 9000);
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  perform public.respond_to_offer(v_req, v_sitter::uuid, 'accept');
  select id into v_m from public.missions where request_id = v_req;
  reset role; perform pg_temp.act(v_owner); set local role authenticated;
  perform public.confirm_mission(v_m);
  reset role;
  update public.missions set start_date = current_date, end_date = current_date + 1 where id = v_m;

  -- No codes for a visit; the Pet Sitter starts it, the Owner cannot.
  perform pg_temp.act(v_sitter); set local role authenticated;
  begin perform public.enter_dropoff_code(v_m, '000000'); assert false, 'codes';
  exception when raise_exception then assert sqlerrm = 'NO_CODES_FOR_SERVICE', sqlerrm; end;
  reset role; perform pg_temp.act(v_owner); set local role authenticated;
  begin perform public.start_mission_now(v_m); assert false, 'owner start';
  exception when raise_exception then assert sqlerrm = 'FORBIDDEN'; end;
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  assert public.start_mission_now(v_m) = 'started';
  reset role;
  assert (select status from public.missions where id = v_m) = 'in_progress';
  assert (select status from public.wallet_entries where mission_id = v_m) = 'held', 'share held';

  -- Before the last day an early end needs a reason; the Owner cannot confirm before the request.
  perform pg_temp.act(v_owner); set local role authenticated;
  begin perform public.confirm_mission_end(v_m); assert false, 'not requested';
  exception when raise_exception then assert sqlerrm = 'END_NOT_REQUESTED'; end;
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  begin perform public.request_mission_end(v_m); assert false, 'reason';
  exception when raise_exception then assert sqlerrm = 'EARLY_REASON_REQUIRED'; end;
  reset role;
  update public.missions set end_date = current_date where id = v_m;
  perform pg_temp.act(v_sitter); set local role authenticated;
  assert public.request_mission_end(v_m) = 'completed';
  reset role; perform pg_temp.act(v_owner); set local role authenticated;
  assert public.confirm_mission_end(v_m) = 'completed';
  reset role;
  assert (select status from public.missions where id = v_m) = 'completed';
  assert (select status from public.wallet_entries where mission_id = v_m) = 'available', 'share available';

  -- A walk whose Owner never answers: settled 24 hours after the request.
  perform pg_temp.act(v_owner); set local role authenticated;
  v_req2 := public.create_booking_request(array['00000000-0000-0000-0000-00000000f001']::uuid[], 'dogWalking', current_date + 199, 1,
    array[v_sitter]::uuid[], 2500);
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  perform public.respond_to_offer(v_req2, v_sitter::uuid, 'accept');
  select id into v_m2 from public.missions where request_id = v_req2;
  reset role; perform pg_temp.act(v_owner); set local role authenticated;
  perform public.confirm_mission(v_m2);
  reset role;
  update public.missions set start_date = current_date, end_date = current_date where id = v_m2;
  perform pg_temp.act(v_sitter); set local role authenticated;
  perform public.start_mission_now(v_m2);
  perform public.request_mission_end(v_m2);
  reset role;
  assert private.auto_end_missions() = 0, 'not right away';
  update public.missions set finish_requested_at = now() - interval '23 hours' where id = v_m2;
  assert private.auto_end_missions() = 0, 'not before 24 h';
  update public.missions set finish_requested_at = now() - interval '25 hours' where id = v_m2;
  assert private.auto_end_missions() = 1;
  assert (select status from public.missions where id = v_m2) = 'completed';

  -- Boarding keeps its codes.
  assert not private.mission_without_codes((select m.id from public.missions m join public.booking_requests r on r.id = m.request_id where r.service = 'boarding' limit 1));
  raise notice 'visits and walks: no codes, sitter starts and ends, owner confirms or 24 h, boarding keeps codes';
end $$;
