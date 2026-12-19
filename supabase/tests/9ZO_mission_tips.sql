-- Tips (19/12/2026): 5 % + 0,25 of payment fees, 2 to 100, once per mission by the Owner within 14 days of the end,
-- a separate payment whose transfer is its own settlement job, never mixed with the mission's money.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

create table public._t (k text primary key, v text);
update private.app_settings set value = 'true' where key = 'payments_required';

-- A paid, completed mission between owner a1 and sitter c1.
do $$
declare v_req text; v_m uuid; v_amount integer; v_code text; v_pick text;
begin
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000f001']::uuid[], 'boarding', current_date + 60, 2,
    array['00000000-0000-0000-0000-0000000000c1']::uuid[], 6000);
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  perform public.respond_to_offer(v_req, '00000000-0000-0000-0000-0000000000c1', 'accept');
  reset role;
  select id into v_m from public.missions where request_id = v_req;
  select q.amount_cents into v_amount from public.stripe_checkout_quote(v_m, '00000000-0000-0000-0000-0000000000a1') q;
  insert into public.mission_payments (mission_id, owner_id, checkout_session_id, amount_cents, currency)
    values (v_m, '00000000-0000-0000-0000-0000000000a1', 'cs_tip_mission', v_amount, 'EUR');

  -- Before the end: no tip.
  begin perform * from public.tip_quote(v_m, '00000000-0000-0000-0000-0000000000a1', 1000); assert false, 'not completed';
  exception when raise_exception then assert sqlerrm = 'INVALID_STATUS', sqlerrm; end;

  assert public.stripe_mark_paid(v_m, 'cs_tip_mission', 'pi_tip_mission', v_amount, 'EUR') = 'confirmed';
  select dropoff_code into v_code from public.mission_codes where mission_id = v_m;
  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  assert public.enter_dropoff_code(v_m, v_code) = 'started';
  v_pick := public.generate_pickup_code(v_m, 'early_sitter');
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  assert public.enter_pickup_code(v_m, v_pick) = 'completed';
  reset role;
  insert into public._t values ('m', v_m::text);
end $$;

-- 1. Quote: server amounts, limits, owner only, members cannot call the service functions.
do $$
declare v_m uuid := (select v::uuid from public._t where k = 'm'); q record;
begin
  select * into q from public.tip_quote(v_m, '00000000-0000-0000-0000-0000000000a1', 1000);
  assert q.fee_cents = 75 and q.net_cents = 925 and q.currency = 'EUR', format('10 €: %s fee, %s net', q.fee_cents, q.net_cents);
  select * into q from public.tip_quote(v_m, '00000000-0000-0000-0000-0000000000a1', 200);
  assert q.fee_cents = 35 and q.net_cents = 165, format('2 €: %s fee, %s net', q.fee_cents, q.net_cents);
  select * into q from public.tip_quote(v_m, '00000000-0000-0000-0000-0000000000a1', 1500);
  assert q.fee_cents = 100 and q.net_cents = 1400, '15 €';
  begin perform * from public.tip_quote(v_m, '00000000-0000-0000-0000-0000000000a1', 199); assert false, 'under 2 €';
  exception when raise_exception then assert sqlerrm = 'TIP_AMOUNT_INVALID', sqlerrm; end;
  begin perform * from public.tip_quote(v_m, '00000000-0000-0000-0000-0000000000a1', 10001); assert false, 'over 100 €';
  exception when raise_exception then assert sqlerrm = 'TIP_AMOUNT_INVALID', sqlerrm; end;
  begin perform * from public.tip_quote(v_m, '00000000-0000-0000-0000-0000000000c1', 1000); assert false, 'not the owner';
  exception when raise_exception then assert sqlerrm = 'FORBIDDEN', sqlerrm; end;

  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  begin perform * from public.tip_quote(v_m, auth.uid(), 1000); assert false, 'members cannot quote';
  exception when insufficient_privilege then null; end;
  begin perform public.tip_mark_paid('cs_x', 'pi_x', 1000, 'EUR'); assert false, 'members cannot mark paid';
  exception when insufficient_privilege then null; end;
  assert (select count(*) from public.tip_settings() where currency = 'EUR' and min_cents = 200 and fee_fixed_cents = 25) = 1, 'settings for the app';
  reset role;
  raise notice 'tips: 5 %% + 0,25 of fees (2 € → 1,65 €, 10 € → 9,25 €), 2 to 100, owner only, service functions private';
end $$;

-- 2. Paid by the webhook: a transfer job of the net amount, a chat event, replay-safe; one tip per mission.
do $$
declare v_m uuid := (select v::uuid from public._t where k = 'm'); q record; v_job record;
begin
  select * into q from public.tip_quote(v_m, '00000000-0000-0000-0000-0000000000a1', 1000);
  insert into public.mission_tips (mission_id, owner_id, sitter_id, amount_cents, fee_cents, net_cents, currency, checkout_session_id)
    values (v_m, '00000000-0000-0000-0000-0000000000a1', q.sitter_id, q.amount_cents, q.fee_cents, q.net_cents, q.currency, 'cs_tip_1');

  -- Open: the owner sees it, the sitter does not yet.
  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  assert (select count(*) from public.mission_tips where mission_id = v_m) = 0, 'sitter does not see an open tip';
  reset role;

  begin perform public.tip_mark_paid('cs_tip_1', 'pi_tip_1', 900, 'EUR'); assert false, 'expected AMOUNT_MISMATCH';
  exception when raise_exception then assert sqlerrm = 'AMOUNT_MISMATCH', sqlerrm; end;
  begin perform public.tip_mark_paid('cs_unknown', 'pi_tip_1', 1000, 'EUR'); assert false, 'expected UNKNOWN_PAYMENT';
  exception when raise_exception then assert sqlerrm = 'UNKNOWN_PAYMENT', sqlerrm; end;
  assert public.tip_mark_paid('cs_tip_1', 'pi_tip_1', 1000, 'eur') = 'paid';
  assert public.tip_mark_paid('cs_tip_1', 'pi_tip_1', 1000, 'EUR') = 'already', 'webhook replay';
  assert (select count(*) from private.stripe_jobs where mission_id = v_m and reason = 'tip') = 1, 'one transfer job';
  select * into v_job from public.stripe_jobs_due(v_m) where reason = 'tip';
  assert v_job.amount_cents = 925 and v_job.payment_intent_id = 'pi_tip_1' and v_job.transfer_group = 'tip-' || v_m::text,
    'the tip transfer uses its own payment and transfer group';
  assert exists (select 1 from public.mission_events where mission_id = v_m and kind = 'tip_paid'
    and payload ->> 'net_cents' = '925'), 'chat event';

  begin perform * from public.tip_quote(v_m, '00000000-0000-0000-0000-0000000000a1', 500); assert false, 'one tip per mission';
  exception when raise_exception then assert sqlerrm = 'TIP_ALREADY_SENT', sqlerrm; end;

  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  assert (select net_cents from public.mission_tips where mission_id = v_m) = 925, 'sitter sees the paid tip';
  reset role;
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a2'); set local role authenticated;
  assert (select count(*) from public.mission_tips where mission_id = v_m) = 0, 'strangers see nothing';
  reset role;

  -- Done: the tip is transferred; the mission's money is untouched.
  perform public.stripe_job_done(v_job.id, 'tr_tip_1');
  assert (select status from public.mission_tips where mission_id = v_m) = 'transferred';
  assert (select transferred_cents from public.mission_payments where mission_id = v_m) = 0, 'mission money untouched by the tip';
  assert public.tip_mark_reversed('pi_tip_1') = v_m, 'dispute finds the tip';
  assert (select status from public.mission_tips where mission_id = v_m) = 'reversed', 'dispute marks it';
  raise notice 'tips: paid by the webhook, own transfer job and group, chat event, replay-safe, one per mission, read by the two parties';
end $$;

-- 3. After 14 days: too late.
do $$
declare v_m uuid := (select v::uuid from public._t where k = 'm');
begin
  delete from public.mission_tips where mission_id = v_m;
  update public.missions set ended_at = now() - interval '15 days' where id = v_m;
  begin perform * from public.tip_quote(v_m, '00000000-0000-0000-0000-0000000000a1', 1000); assert false, 'window closed';
  exception when raise_exception then assert sqlerrm = 'TIP_WINDOW_CLOSED', sqlerrm; end;
  raise notice 'tips: closed 14 days after the end of the mission';
end $$;

update private.app_settings set value = 'false' where key = 'payments_required';
drop table public._t;
