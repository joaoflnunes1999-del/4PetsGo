-- Mission chat on the server: read receipts and the sitter's pick-up code.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare
  v_owner text := '00000000-0000-0000-0000-0000000000a1';
  v_sitter text := '00000000-0000-0000-0000-0000000000c1';
  v_req text; v_m uuid; v_code text; v_pick text; v_at timestamptz;
begin
  perform pg_temp.act(v_owner); set local role authenticated;
  v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000f001']::uuid[], 'boarding', current_date, 2,
    array[v_sitter]::uuid[], 6000);
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  perform public.respond_to_offer(v_req, v_sitter::uuid, 'accept');
  select id into v_m from public.missions where request_id = v_req;
  reset role; perform pg_temp.act(v_owner); set local role authenticated;
  perform public.confirm_mission(v_m);
  v_code := public.get_dropoff_code(v_m);
  insert into public.messages (mission_id, sender_id, body) values (v_m, auth.uid(), 'Bonjour !');

  -- The sitter reads: the owner sees it (blue ticks); nobody writes a read for someone else.
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  v_at := public.mark_mission_read(v_m);
  assert v_at is not null;
  reset role; perform pg_temp.act(v_owner); set local role authenticated;
  assert (select count(*) from public.mission_reads where mission_id = v_m and member_id = v_sitter::uuid) = 1, 'owner sees the sitter read';
  begin
    insert into public.mission_reads (mission_id, member_id) values (v_m, v_sitter::uuid);
    assert false, 'reads are written by the function only';
  exception when insufficient_privilege then null;
  end;

  -- A stranger can neither mark nor see.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c2'); set local role authenticated;
  begin perform public.mark_mission_read(v_m); assert false, 'stranger';
  exception when raise_exception then assert sqlerrm = 'FORBIDDEN'; end;
  assert (select count(*) from public.mission_reads where mission_id = v_m) = 0, 'stranger sees no reads';

  -- Pick-up code: the sitter reads it back, the owner cannot.
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  assert public.get_pickup_code(v_m) is null, 'no code before the hand-over';
  assert public.enter_dropoff_code(v_m, v_code) = 'started';
  v_pick := public.generate_pickup_code(v_m, 'early_owner');
  assert public.get_pickup_code(v_m) = v_pick, 'sitter reads the pick-up code back';
  reset role; perform pg_temp.act(v_owner); set local role authenticated;
  begin perform public.get_pickup_code(v_m); assert false, 'owner must not read the pick-up code';
  exception when raise_exception then assert sqlerrm = 'FORBIDDEN'; end;
  reset role;
  raise notice 'mission chat: read receipts per party, pick-up code readable by the sitter only';
end $$;
