-- Walk Update: during a dog walk only, one per walk, by the mission's Pet Sitter; 7 or 10 Paw Points; the Owner reads it.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare
  v_owner text := '00000000-0000-0000-0000-0000000000a1';
  v_sitter text := '00000000-0000-0000-0000-0000000000c1';
  v_req text; v_m uuid; v_points integer; v_before integer; v_ok boolean;
  v_long text := 'Il a marché tranquillement au bord du lac, a reniflé chaque arbre, salué deux chiens calmes et bu beaucoup d’eau.';
begin
  insert into public.sitter_services (sitter_id, type, walk_price_cents) values (v_sitter::uuid, 'dogWalking', 1500) on conflict do nothing;
  -- Two walks.
  perform pg_temp.act(v_owner); set local role authenticated;
  v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000f001']::uuid[], 'dogWalking', current_date + 211, 2,
    array[v_sitter]::uuid[], 5000);
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  perform public.respond_to_offer(v_req, v_sitter::uuid, 'accept');
  select id into v_m from public.missions where request_id = v_req;
  reset role; perform pg_temp.act(v_owner); set local role authenticated;
  perform public.confirm_mission(v_m);
  reset role;
  update public.missions set start_date = current_date, end_date = current_date where id = v_m;

  -- Not before the walk has started.
  perform pg_temp.act(v_sitter); set local role authenticated;
  begin perform public.submit_walk_update(v_m, 1, true, false, 'calm', 'fine'); v_ok := false;
  exception when raise_exception then v_ok := sqlerrm = 'NOT_DURING_WALK'; end;
  assert v_ok, 'before start';
  perform public.start_mission_now(v_m);
  reset role;
  select paw_points into v_before from public.sitter_profiles where id = v_sitter::uuid;

  -- The Owner cannot send one.
  perform pg_temp.act(v_owner); set local role authenticated;
  begin perform public.submit_walk_update(v_m, 1, true, false, 'calm', 'fine'); v_ok := false;
  exception when raise_exception then v_ok := sqlerrm = 'FORBIDDEN'; end;
  reset role;
  assert v_ok, 'owner refused';

  -- Walk 1, short comment: 7 Paw Points; walk 2, detailed comment: 10; walk 3 does not exist; no second walk 1.
  perform pg_temp.act(v_sitter); set local role authenticated;
  v_points := public.submit_walk_update(v_m, 1, true, true, 'playful', 'none', 'Super balade', null, 25);
  assert v_points = 7, 'short comment';
  v_points := public.submit_walk_update(v_m, 2, false, true, 'pulls', 'avoided', v_long, null, 40);
  assert v_points = 10, 'detailed comment';
  begin perform public.submit_walk_update(v_m, 3, true, false, 'calm', 'fine'); v_ok := false;
  exception when raise_exception then v_ok := sqlerrm = 'INVALID_WALK'; end;
  assert v_ok, 'only 2 walks';
  begin perform public.submit_walk_update(v_m, 1, true, false, 'calm', 'fine'); v_ok := false;
  exception when raise_exception then v_ok := sqlerrm = 'WALK_ALREADY_SENT'; end;
  assert v_ok, 'one per walk';
  reset role;
  assert (select paw_points from public.sitter_profiles where id = v_sitter::uuid) = v_before + 17, 'Paw Points credited';
  assert (select count(*) from public.mission_events where mission_id = v_m and kind = 'walk_update') = 2, 'events';

  -- The Owner reads them.
  perform pg_temp.act(v_owner); set local role authenticated;
  assert (select count(*) from public.walk_updates where mission_id = v_m) = 2, 'owner reads';
  reset role;

  -- After « Terminer la mission », no more Walk Update (walk 2 removed to try again).
  delete from public.walk_updates where mission_id = v_m and walk_index = 2;
  perform pg_temp.act(v_sitter); set local role authenticated;
  perform public.request_mission_end(v_m);
  begin perform public.submit_walk_update(v_m, 2, true, false, 'calm', 'fine'); v_ok := false;
  exception when raise_exception then v_ok := sqlerrm = 'NOT_DURING_WALK'; end;
  reset role;
  assert v_ok, 'not after the end';

  raise notice 'walk updates: during the walk only, one per walk, 7 or 10 Paw Points, read by the Owner';
end $$;
