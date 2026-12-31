-- Quality in the levels (block B9, 31/12/2026): published Owner review ±, liked report +2, Pet Sitter cancellation
-- −30 / −50, at most 60 quality points per mission, never under 0, members cannot write points themselves.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.mission(p_start integer) returns uuid language plpgsql as $$
declare v_req text;
begin
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000f001']::uuid[], 'boarding', current_date + p_start, 2,
    array['00000000-0000-0000-0000-0000000000c1']::uuid[], 6000);
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  perform public.respond_to_offer(v_req, '00000000-0000-0000-0000-0000000000c1', 'accept');
  reset role;
  return (select id from public.missions where request_id = v_req);
end $$;
create or replace function pg_temp.points() returns integer language sql as $$
  select paw_points from public.sitter_profiles where id = '00000000-0000-0000-0000-0000000000c1';
$$;

do $$
declare v_m uuid; v_code text; v_pick text; v_before integer;
begin
  update public.sitter_profiles set paw_points = 100 where id = '00000000-0000-0000-0000-0000000000c1';
  v_m := pg_temp.mission(300);
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  perform public.confirm_mission(v_m);
  reset role;
  select dropoff_code into v_code from public.mission_codes where mission_id = v_m;
  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  assert public.enter_dropoff_code(v_m, v_code) = 'started';
  perform public.submit_first_night_update(v_m, 'calm', 'relaxed');
  -- Members cannot write points.
  begin perform private.add_quality_points(auth.uid(), v_m, 50, 'review'); assert false, 'members cannot add points';
  exception when insufficient_privilege then null; end;
  -- Only the Owner likes.
  begin perform public.like_mission_report(v_m); assert false, 'sitter cannot like';
  exception when raise_exception then assert sqlerrm = 'FORBIDDEN', sqlerrm; end;
  reset role;

  v_before := pg_temp.points();
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  assert public.like_mission_report(v_m) = 2, 'liked: +2';
  assert public.like_mission_report(v_m) = 0, 'liked twice: nothing more';
  begin perform public.like_mission_report(v_m, 1); assert false, 'no such walk';
  exception when raise_exception then assert sqlerrm = 'REPORT_NOT_FOUND', sqlerrm; end;
  reset role;
  assert pg_temp.points() = v_before + 2, 'balance +2';
  assert (select liked_at is not null from public.first_night_reports where mission_id = v_m), 'liked_at set';

  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  v_pick := public.generate_pickup_code(v_m, 'early_sitter');
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  assert public.enter_pickup_code(v_m, v_pick) = 'completed';
  -- Owner review alone: not published yet, nothing.
  v_before := pg_temp.points();
  perform public.submit_review(v_m, '{"care":5,"communication":5,"punctuality":5,"overall":5}');
  reset role;
  assert pg_temp.points() = v_before, 'unpublished review: nothing yet';
  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  perform public.submit_review(v_m, '{"punctuality":5,"communication":5,"agreements":5,"handover":5}');
  reset role;
  assert pg_temp.points() = v_before + 10, format('5★ published: +10 (%s → %s)', v_before, pg_temp.points());
  assert (select points from public.paw_points_ledger where mission_id = v_m and reason = 'review') = 10, 'ledger';

  -- The cap: 60 quality points per mission (12 already).
  assert private.add_quality_points('00000000-0000-0000-0000-0000000000c1', v_m, 55, 'report_liked:walk_9') = 48, 'capped at 60';
  assert private.add_quality_points('00000000-0000-0000-0000-0000000000c1', v_m, 2, 'report_liked:walk_8') = 0, 'cap reached';

  assert private.review_quality_points(4) = 5 and private.review_quality_points(3) = 0
     and private.review_quality_points(2.4) = -10 and private.review_quality_points(1) = -10, 'scale';
  raise notice 'quality points: published review ±, liked report +2 once, 60 per mission at most, owner only';
end $$;

-- Cancellations by the Pet Sitter: −30 well ahead, −50 under 48 h, never under 0; the Owner's cancellation costs nothing.
do $$
declare v_m uuid; v_before integer;
begin
  v_m := pg_temp.mission(310);
  v_before := pg_temp.points();
  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  perform public.cancel_mission(v_m, 'test');
  reset role;
  assert pg_temp.points() = v_before - 30, format('−30 (%s → %s)', v_before, pg_temp.points());

  v_m := pg_temp.mission(320);
  update public.missions set start_date = current_date + 1 where id = v_m;
  update public.sitter_profiles set paw_points = 20 where id = '00000000-0000-0000-0000-0000000000c1';
  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  perform public.cancel_mission(v_m, 'test');
  reset role;
  assert pg_temp.points() = 0, 'never under 0';
  assert (select points from public.paw_points_ledger where mission_id = v_m and reason = 'sitter_cancel') = -20, 'ledger keeps the real change';

  update public.sitter_profiles set paw_points = 100 where id = '00000000-0000-0000-0000-0000000000c1';
  v_m := pg_temp.mission(330);
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  perform public.cancel_mission(v_m, 'test');
  reset role;
  assert pg_temp.points() = 100, 'owner cancellation: no change';
  raise notice 'quality points: Pet Sitter cancellation −30 / −50 under 48 h, never under 0, Owner cancellation free';
end $$;
