-- Owner Club: the server alone writes subscriptions and club_until; members pay a 1 % fee (kept by 4PetsGo if they cancel).
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

create or replace function pg_temp.locked_mission(p_start date, p_days integer) returns uuid language plpgsql as $$
declare v_req text; v_m uuid;
begin
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000f001']::uuid[], 'boarding', p_start, p_days,
    array['00000000-0000-0000-0000-0000000000c1']::uuid[], 10000);
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  perform public.respond_to_offer(v_req, '00000000-0000-0000-0000-0000000000c1', 'accept');
  reset role;
  select id into v_m from public.missions where request_id = v_req;
  return v_m;
end $$;

do $$
declare
  v_a1 uuid := '00000000-0000-0000-0000-0000000000a1';
  v_c1 uuid := '00000000-0000-0000-0000-0000000000c1';
  v_m uuid;
  v_q record;
begin
  -- A member cannot make themself a Club member.
  perform pg_temp.act(v_a1::text); set local role authenticated;
  update public.profiles set club_until = now() + interval '1 year', owner_club = true where id = auth.uid();
  begin perform public.club_sync_subscription(auth.uid(), 'stripe', 'EUR', 'active', now() + interval '1 year', false);
    assert false, 'members cannot write subscriptions';
  exception when insufficient_privilege then null; end;
  begin insert into public.owner_subscriptions (profile_id, source, status) values (auth.uid(), 'stripe', 'active');
    assert false, 'no direct insert';
  exception when insufficient_privilege then null; end;
  reset role;
  assert (select club_until is null and not owner_club from public.profiles where id = v_a1), 'club_until is server-owned';
  begin perform public.club_sync_subscription(v_c1, 'stripe', 'EUR', 'active', now() + interval '1 year', false);
    assert false, 'owners only';
  exception when raise_exception then assert sqlerrm = 'OWNERS_ONLY', sqlerrm; end;

  -- Not a member: 5 %.
  v_m := pg_temp.locked_mission(current_date + 70, 2);
  select * into v_q from public.stripe_checkout_quote(v_m, v_a1);
  assert v_q.owner_fee_cents = 500 and v_q.amount_cents = 10500, 'free: 5 %: ' || v_q.owner_fee_cents;
  perform pg_temp.act(v_a1::text); set local role authenticated;
  perform public.cancel_mission(v_m, 'test');
  reset role;

  -- The webhook records the yearly subscription: member until the end of the period, 1 % fee.
  perform public.club_sync_subscription(v_a1, 'stripe', 'EUR', 'active', now() + interval '1 year', false, 'sub_club_1');
  assert private.is_club(v_a1) and (select owner_club from public.profiles where id = v_a1), 'member';
  v_m := pg_temp.locked_mission(current_date + 74, 2);
  select * into v_q from public.stripe_checkout_quote(v_m, v_a1);
  assert v_q.owner_fee_cents = 100 and v_q.amount_cents = 10100, 'club: 1 %: ' || v_q.owner_fee_cents;
  perform private.confirm_mission_core(v_m);
  assert (select owner_fee_cents = 100 and owner_club from public.missions where id = v_m), 'fee kept on the mission';

  -- The member cancels more than 24 h before: the whole service price goes back, 4PetsGo keeps its 1 % (09/12/2026).
  perform pg_temp.act(v_a1::text); set local role authenticated;
  perform public.cancel_mission(v_m, 'plans changed');
  reset role;
  assert (select owner_fee_refund_cents = 0 and refund_cents = 10000 and cancellation_fee_cents = 0 from public.missions where id = v_m),
    'club: service price refunded, fee kept';

  -- Only the subscriber reads the subscription; the crown (club_until) is public.
  perform pg_temp.act(v_a1::text); set local role authenticated;
  assert (select count(*) from public.owner_subscriptions) = 1;
  reset role;
  perform pg_temp.act(v_c1::text); set local role authenticated;
  assert (select count(*) from public.owner_subscriptions) = 0, 'subscriptions are private';
  assert (select club_until is not null from public.profiles where id = v_a1), 'the crown is public';
  reset role;

  -- Cancelled: no longer a member, 5 % again.
  perform public.club_sync_subscription(v_a1, 'stripe', 'EUR', 'canceled', now() + interval '1 year', false);
  assert not private.is_club(v_a1) and not (select owner_club from public.profiles where id = v_a1);
  raise notice 'owner club: server-only subscriptions, 1 %% fee for members (5 %% otherwise), free cancellation up to 24 h for members (fee kept)';
end $$;
