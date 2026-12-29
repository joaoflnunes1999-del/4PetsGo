-- Stripe payments: confirmation by payment, settlement jobs (transfer to the sitter, refunds) from the existing rules.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

create or replace function pg_temp.locked_mission(p_start date, p_days integer) returns uuid language plpgsql as $$
declare v_req text; v_m uuid;
begin
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000f001']::uuid[], 'boarding', p_start, p_days,
    array['00000000-0000-0000-0000-0000000000c1']::uuid[], 6000);
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  perform public.respond_to_offer(v_req, '00000000-0000-0000-0000-0000000000c1', 'accept');
  reset role;
  select id into v_m from public.missions where request_id = v_req;
  return v_m;
end $$;

-- Checkout opened by the Edge Function (service role) for the server's amount.
create or replace function pg_temp.open_checkout(p_m uuid, p_session text) returns integer language plpgsql as $$
declare v_amount integer; v_currency text;
begin
  select q.amount_cents, q.currency into v_amount, v_currency
  from public.stripe_checkout_quote(p_m, '00000000-0000-0000-0000-0000000000a1') q;
  insert into public.mission_payments (mission_id, owner_id, checkout_session_id, amount_cents, currency)
  values (p_m, '00000000-0000-0000-0000-0000000000a1', p_session, v_amount, v_currency)
  on conflict (mission_id) do update set checkout_session_id = excluded.checkout_session_id, status = 'open';
  return v_amount;
end $$;

create table public._s (k text primary key, v text);
update private.app_settings set value = 'true' where key = 'payments_required';

-- 1. Only the payment confirms; amounts come from the server; the webhook is idempotent.
do $$
declare v_m uuid := pg_temp.locked_mission(current_date + 20, 3); v_amount integer;
begin
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  begin perform public.confirm_mission(v_m); assert false, 'expected PAYMENT_REQUIRED';
  exception when raise_exception then assert sqlerrm = 'PAYMENT_REQUIRED', sqlerrm; end;
  begin perform * from public.stripe_checkout_quote(v_m, auth.uid()); assert false, 'members cannot quote';
  exception when insufficient_privilege then null; end;
  begin perform * from public.stripe_mark_paid(v_m, 'cs_x', 'pi_x', 1, 'EUR'); assert false, 'members cannot mark paid';
  exception when insufficient_privilege then null; end;
  reset role;

  begin perform * from public.stripe_checkout_quote(v_m, '00000000-0000-0000-0000-0000000000c1'); assert false, 'not the owner';
  exception when raise_exception then assert sqlerrm = 'FORBIDDEN', sqlerrm; end;
  v_amount := pg_temp.open_checkout(v_m, 'cs_test_1');
  assert v_amount = 6600, 'price + 10 % owner fee: ' || v_amount;
  begin perform public.stripe_mark_paid(v_m, 'cs_test_1', 'pi_1', 6000, 'EUR'); assert false, 'expected AMOUNT_MISMATCH';
  exception when raise_exception then assert sqlerrm = 'AMOUNT_MISMATCH', sqlerrm; end;
  begin perform public.stripe_mark_paid(v_m, 'cs_other', 'pi_1', 6600, 'EUR'); assert false, 'expected UNKNOWN_PAYMENT';
  exception when raise_exception then assert sqlerrm = 'UNKNOWN_PAYMENT', sqlerrm; end;
  assert public.stripe_mark_paid(v_m, 'cs_test_1', 'pi_1', 6600, 'eur') = 'confirmed';
  assert public.stripe_mark_paid(v_m, 'cs_test_1', 'pi_1', 6600, 'EUR') = 'already', 'webhook replay';
  assert (select status from public.missions where id = v_m) = 'confirmed';
  assert (select owner_fee_cents from public.missions where id = v_m) = 600;
  assert exists (select 1 from public.mission_codes where mission_id = v_m), 'drop-off code created';
  begin perform * from public.stripe_checkout_quote(v_m, '00000000-0000-0000-0000-0000000000a1'); assert false, 'paid';
  exception when raise_exception then assert sqlerrm in ('INVALID_STATUS', 'ALREADY_PAID'), sqlerrm; end;

  -- Only the owner reads the payment; nobody reads the job queue.
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  assert (select count(*) from public.mission_payments where mission_id = v_m) = 1, 'owner sees the payment';
  begin perform count(*) from private.stripe_jobs; assert false, 'jobs are private';
  exception when insufficient_privilege then null; end;
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  assert (select count(*) from public.mission_payments where mission_id = v_m) = 0, 'sitter does not see the card payment';
  reset role;
  insert into public._s values ('m1', v_m::text);
  raise notice 'stripe: only a paid Checkout confirms, server amount (price + 10 %%), replay-safe, private to the owner';
end $$;

-- 2. The sitter withdraws on day 1 of 3: pro rata to the sitter, the rest and the 10 % fee back to the owner.
do $$
declare v_m uuid := (select v::uuid from public._s where k = 'm1'); v_code text; v_pick text; v_n integer;
begin
  select dropoff_code into v_code from public.mission_codes where mission_id = v_m;
  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  assert public.enter_dropoff_code(v_m, v_code) = 'started';
  v_pick := public.generate_pickup_code(v_m, 'early_sitter');
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  assert (select count(*) from public.mission_payments) >= 1;
  assert public.enter_pickup_code(v_m, v_pick) = 'completed';
  reset role;
  assert (select amount_cents from private.stripe_jobs where mission_id = v_m and kind = 'refund') = 4000 + 600,
    'two unused days and the owner fee refunded';
  assert (select amount_cents from private.stripe_jobs where mission_id = v_m and kind = 'transfer') = 2000 - 100,
    'one day minus the 5 %% commission to the sitter';
  select count(*) into v_n from public.stripe_jobs_due(v_m);
  assert v_n = 2, 'both jobs due now: ' || v_n;
  assert not (select bool_or(transfers_enabled) from public.stripe_jobs_due(v_m)), 'no Stripe account yet: transfer waits';

  perform public.stripe_job_failed((select id from private.stripe_jobs where mission_id = v_m and kind = 'transfer'), 'ACCOUNT_NOT_READY');
  assert not exists (select 1 from public.stripe_jobs_due(v_m) where kind = 'transfer'), 'transfer waits';

  -- The sitter's account is ready: the waiting transfer is due again and goes through; wallet line paid out.
  insert into public.stripe_accounts (profile_id, account_id, country, currency, transfers_enabled, payouts_enabled)
  values ('00000000-0000-0000-0000-0000000000c1', 'acct_test_c1', 'FR', 'EUR', true, true);
  perform public.stripe_account_ready('00000000-0000-0000-0000-0000000000c1');
  assert (select account_id from public.stripe_jobs_due(v_m) where kind = 'transfer') = 'acct_test_c1';
  perform public.stripe_job_failed((select id from private.stripe_jobs where mission_id = v_m and kind = 'refund'), 'network');
  assert (select count(*) from public.stripe_jobs_due(v_m)) = 1, 'a failed job is retried later, not at once';
  perform public.stripe_job_done((select id from private.stripe_jobs where mission_id = v_m and kind = 'transfer'), 'tr_1');
  perform public.stripe_job_done((select id from private.stripe_jobs where mission_id = v_m and kind = 'transfer'), 'tr_1');
  assert (select transferred_cents from public.mission_payments where mission_id = v_m) = 1900, 'done once only';
  assert (select status from public.wallet_entries where mission_id = v_m) = 'paid_out', 'wallet: paid out';
  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  assert (select count(*) from public.stripe_accounts) = 1, 'sitter reads own Stripe status';
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  assert (select count(*) from public.stripe_accounts) = 0, 'nobody else reads it';
  reset role;
  raise notice 'stripe: end code queues the transfer (price − commission, pro rata) and the refunds; transfer waits for the account; idempotent';
end $$;

-- 3. Owner cancels 5 days before: 75 %% refunded, the 10 %% fee kept; the cancellation fee waits 48 h; waiving it refunds it.
do $$
declare v_m uuid := pg_temp.locked_mission(current_date + 5, 2);
begin
  perform pg_temp.open_checkout(v_m, 'cs_test_3');
  assert public.stripe_mark_paid(v_m, 'cs_test_3', 'pi_3', 6600, 'EUR') = 'confirmed';
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  perform public.cancel_mission(v_m, 'plans changed');
  reset role;
  assert (select amount_cents from private.stripe_jobs where mission_id = v_m and kind = 'refund' and reason = 'cancelled') = 4500,
    '75 %% of the price, not the fee';
  assert (select amount_cents from private.stripe_jobs where mission_id = v_m and kind = 'transfer') = 1500 - 75;
  assert not exists (select 1 from public.stripe_jobs_due(v_m) where kind = 'transfer'), 'cancellation fee waits 48 h';
  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  perform public.waive_cancellation_fee(v_m);
  reset role;
  assert (select status from private.stripe_jobs where mission_id = v_m and kind = 'transfer') = 'cancelled';
  assert (select amount_cents from private.stripe_jobs where mission_id = v_m and reason = 'waived') = 1500, 'retained part refunded';
  raise notice 'stripe: owner cancellation refunds 75 %% (fee kept), fee transfer delayed 48 h, waiver refunds it instead';
end $$;

-- 4. Sitter cancels: everything back. Payment arriving after a cancellation: refunded in full. Too early: refused.
do $$
declare v_m uuid := pg_temp.locked_mission(current_date + 62, 2); v_m2 uuid; v_m3 uuid;
begin
  perform pg_temp.open_checkout(v_m, 'cs_test_4');
  perform public.stripe_mark_paid(v_m, 'cs_test_4', 'pi_4', 6600, 'EUR');
  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  perform public.cancel_mission(v_m, 'emergency');
  reset role;
  assert (select amount_cents from private.stripe_jobs where mission_id = v_m and kind = 'refund') = 6600, 'all back incl. fee';
  assert not exists (select 1 from private.stripe_jobs where mission_id = v_m and kind = 'transfer');

  v_m2 := pg_temp.locked_mission(current_date + 70, 2);
  perform pg_temp.open_checkout(v_m2, 'cs_test_5');
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  perform public.cancel_mission(v_m2, 'changed my mind');
  reset role;
  assert public.stripe_mark_paid(v_m2, 'cs_test_5', 'pi_5', 6600, 'EUR') = 'refund';
  assert (select amount_cents from private.stripe_jobs where mission_id = v_m2 and reason = 'late_payment') = 6600;

  v_m3 := pg_temp.locked_mission(current_date + 100, 2);
  begin perform pg_temp.open_checkout(v_m3, 'cs_test_6'); assert false, 'expected PAYMENT_TOO_EARLY';
  exception when raise_exception then assert sqlerrm = 'PAYMENT_TOO_EARLY', sqlerrm; end;
  raise notice 'stripe: sitter cancellation refunds all, late payment refunded, payment opens 85 days before the end';
end $$;

update private.app_settings set value = 'false' where key = 'payments_required';
delete from public.stripe_accounts;
drop table public._s;

-- 5. Cancelling a mission (paid or not) closes its request too.
create table public._s (k text primary key, v text);
update private.app_settings set value = 'true' where key = 'payments_required';
do $$
declare v_m uuid := pg_temp.locked_mission(current_date + 75, 2); v_req text;
begin
  select request_id into v_req from public.missions where id = v_m;
  assert (select status from public.booking_requests where id = v_req) = 'locked';
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  perform public.cancel_mission(v_m, '');
  reset role;
  assert (select status from public.booking_requests where id = v_req) = 'cancelled', 'request cancelled with its mission';
  assert not exists (select 1 from private.stripe_jobs where mission_id = v_m), 'unpaid: nothing to refund';
  raise notice 'stripe: cancelling an unpaid mission closes the request, nothing to refund';
end $$;
update private.app_settings set value = 'false' where key = 'payments_required';
drop table public._s;
