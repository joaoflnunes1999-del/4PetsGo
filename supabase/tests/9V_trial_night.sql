-- Nuit d'essai: boarding only, 2–14 days before; two prices in the negotiation; offered (0) or dropped; blocks the
-- agenda; report and « On continue »; the Owner who cancels before continuing gets 100 % of the stay back.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare
  v_owner text := '00000000-0000-0000-0000-0000000000a1';
  v_sitter text := '00000000-0000-0000-0000-0000000000c1';
  v_pet uuid[] := array['00000000-0000-0000-0000-00000000f001']::uuid[];
  v_req text; v_m uuid; v_ok boolean; v_o public.offers; v_mm public.missions; v_free integer;
begin
  perform pg_temp.act(v_owner); set local role authenticated;
  -- Rules of the date and the service.
  begin perform public.create_booking_request(v_pet, 'dogWalking', current_date + 231, 1, array[v_sitter]::uuid[], 3000,
          null, '[]', '{}', current_date + 228, 1000); v_ok := false;
  exception when raise_exception then v_ok := sqlerrm = 'TRIAL_BOARDING_ONLY'; end;
  assert v_ok, 'boarding only';
  begin perform public.create_booking_request(v_pet, 'boarding', current_date + 231, 3, array[v_sitter]::uuid[], 30000,
          null, '[]', '{}', current_date + 230, 1000); v_ok := false;
  exception when raise_exception then v_ok := sqlerrm = 'INVALID_TRIAL_DATE'; end;
  assert v_ok, 'at least 2 days before';
  begin perform public.create_booking_request(v_pet, 'boarding', current_date + 231, 3, array[v_sitter]::uuid[], 30000,
          null, '[]', '{}', current_date + 216, 1000); v_ok := false;
  exception when raise_exception then v_ok := sqlerrm = 'INVALID_TRIAL_DATE'; end;
  assert v_ok, 'at most 14 days before';

  -- A request with a trial night at 11 €: the offer is the total, the trial price is kept apart.
  v_req := public.create_booking_request(v_pet, 'boarding', current_date + 231, 3, array[v_sitter]::uuid[], 30000,
    null, '[]', '{}', current_date + 228, 1100);
  select * into v_o from public.offers where request_id = v_req;
  assert v_o.price_cents = 31100 and v_o.trial_cents = 1100, 'owner offer';
  -- The Owner cannot offer the night on the Pet Sitter's behalf.
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  -- Counter with two prices: 320 € the stay, 15 € the night.
  perform public.respond_to_offer(v_req, v_sitter::uuid, 'counter', 32000, null, null, 1500);
  select * into v_o from public.offers where request_id = v_req order by seq desc limit 1;
  assert v_o.price_cents = 33500 and v_o.trial_cents = 1500, 'sitter counter';
  reset role; perform pg_temp.act(v_owner); set local role authenticated;
  begin perform public.respond_to_offer(v_req, v_sitter::uuid, 'accept_free_trial'); v_ok := false;
  exception when raise_exception then v_ok := sqlerrm = 'FORBIDDEN'; end;
  assert v_ok, 'only the Pet Sitter offers it';
  perform public.respond_to_offer(v_req, v_sitter::uuid, 'accept');
  reset role;
  select * into v_mm from public.missions where request_id = v_req;
  assert v_mm.price_cents = 33500 and v_mm.trial_cents = 1500 and v_mm.trial_date = current_date + 228
    and v_mm.trial_status = 'pending', 'mission with its trial night';
  -- The trial night blocks the agenda.
  assert exists (select 1 from private.sitter_loads(v_sitter::uuid) l where l.day = current_date + 228 and l.boarding), 'agenda';

  perform pg_temp.act(v_owner); set local role authenticated;
  perform public.confirm_mission(v_mm.id);
  -- Not before the night.
  begin perform public.continue_after_trial(v_mm.id); v_ok := false;
  exception when raise_exception then v_ok := sqlerrm = 'TRIAL_NOT_YET'; end;
  assert v_ok, 'continue only after the night';
  reset role;
  -- The night was yesterday, the stay starts in 2 days.
  update public.missions set trial_date = current_date - 1, start_date = current_date + 2, end_date = current_date + 4 where id = v_mm.id;
  perform pg_temp.act(v_sitter); set local role authenticated;
  perform public.submit_trial_report(v_mm.id, 'well', 'all', 'playful', 'Il a dormi au pied du lit.');
  begin perform public.submit_trial_report(v_mm.id, 'well', 'all', 'calm'); v_ok := false;
  exception when raise_exception then v_ok := sqlerrm = 'TRIAL_REPORT_SENT'; end;
  assert v_ok, 'one report';
  reset role; perform pg_temp.act(v_owner); set local role authenticated;
  assert (select count(*) from public.trial_night_reports where mission_id = v_mm.id) = 1, 'owner reads the report';
  -- « Annuler la garde »: 100 % of the stay back even 2 days before; the night stays paid to the Pet Sitter.
  perform public.cancel_mission(v_mm.id, 'trial');
  reset role;
  select * into v_mm from public.missions where id = v_mm.id;
  assert v_mm.status = 'cancelled' and v_mm.refund_cents = 32000 and v_mm.cancellation_fee_cents = 1500, 'stay refunded, night paid';
  assert (select amount_cents from public.wallet_entries where mission_id = v_mm.id)
    = 1500 - round(1500 * v_mm.sitter_commission_rate), 'night in the wallet';

  -- The Pet Sitter offers the night: 0 €, counted on the profile.
  select free_trials into v_free from public.sitter_profiles where id = v_sitter::uuid;
  perform pg_temp.act(v_owner); set local role authenticated;
  v_req := public.create_booking_request(v_pet, 'boarding', current_date + 251, 3, array[v_sitter]::uuid[], 30000,
    null, '[]', '{}', current_date + 245, 1100);
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  perform public.respond_to_offer(v_req, v_sitter::uuid, 'accept_free_trial');
  -- A Pet Sitter cannot raise their own counter of free nights.
  update public.sitter_profiles set free_trials = 99 where id = v_sitter::uuid;
  reset role;
  select * into v_mm from public.missions where request_id = v_req;
  assert v_mm.price_cents = 30000 and v_mm.trial_cents = 0 and v_mm.trial_status = 'pending', 'free night';
  assert (select free_trials from public.sitter_profiles where id = v_sitter::uuid) = v_free + 1, 'badge counter';

  -- After « On continue », the brackets apply to the stay; the night is spent.
  perform pg_temp.act(v_owner); set local role authenticated;
  perform public.confirm_mission(v_mm.id);
  reset role;
  update public.missions set trial_date = current_date - 1, trial_cents = 1000, price_cents = 31000,
    start_date = current_date + 4, end_date = current_date + 6 where id = v_mm.id;
  perform pg_temp.act(v_owner); set local role authenticated;
  perform public.continue_after_trial(v_mm.id);
  perform public.cancel_mission(v_mm.id, 'later');
  reset role;
  select * into v_mm from public.missions where id = v_mm.id;
  assert v_mm.trial_status = 'continued' and v_mm.refund_cents = 22500 and v_mm.cancellation_fee_cents = 8500,
    format('brackets after continuing: %s / %s', v_mm.refund_cents, v_mm.cancellation_fee_cents);

  -- Accepted without the trial night: no night on the mission nor in the agenda.
  perform pg_temp.act(v_owner); set local role authenticated;
  v_req := public.create_booking_request(v_pet, 'boarding', current_date + 271, 3, array[v_sitter]::uuid[], 30000,
    null, '[]', '{}', current_date + 266, 1100);
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  perform public.respond_to_offer(v_req, v_sitter::uuid, 'accept_without_trial');
  reset role;
  select * into v_mm from public.missions where request_id = v_req;
  assert v_mm.price_cents = 30000 and v_mm.trial_date is null and v_mm.trial_status is null, 'without the night';
  assert not exists (select 1 from private.sitter_loads(v_sitter::uuid) l where l.day = current_date + 266), 'agenda free';

  -- The stay starts: the Owner has continued.
  perform pg_temp.act(v_owner); set local role authenticated;
  v_req := public.create_booking_request(v_pet, 'boarding', current_date + 291, 3, array[v_sitter]::uuid[], 30000,
    null, '[]', '{}', current_date + 286, 500);
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  perform public.respond_to_offer(v_req, v_sitter::uuid, 'accept');
  reset role;
  select * into v_mm from public.missions where request_id = v_req;
  update public.missions set status = 'in_progress' where id = v_mm.id;
  assert (select trial_status from public.missions where id = v_mm.id) = 'continued', 'continued on start';

  raise notice 'trial night: rules, two prices, offered or dropped, agenda, report, continue, 100 %% of the stay back';
end $$;
