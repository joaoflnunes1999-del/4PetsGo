-- Closing an account: missions settled by the existing rules, the other party alerted, money first, records kept.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.mission(p_owner text, p_pet text, p_sitter text, p_start date, p_days integer) returns uuid language plpgsql as $$
declare v_req text; v_m uuid;
begin
  perform pg_temp.act(p_owner); set local role authenticated;
  v_req := public.create_booking_request(array[p_pet]::uuid[], 'boarding', p_start, p_days, array[p_sitter]::uuid[], 6000);
  reset role; perform pg_temp.act(p_sitter); set local role authenticated;
  perform public.respond_to_offer(v_req, p_sitter::uuid, 'accept');
  reset role;
  select id into v_m from public.missions where request_id = v_req;
  return v_m;
end $$;
create or replace function pg_temp.pay(p_m uuid, p_owner text) returns void language plpgsql as $$
declare v_amount integer;
begin
  select amount_cents into v_amount from public.stripe_checkout_quote(p_m, p_owner::uuid);
  insert into public.mission_payments (mission_id, owner_id, checkout_session_id, amount_cents, currency)
  values (p_m, p_owner::uuid, 'cs_' || p_m, v_amount, 'EUR');
  perform public.stripe_mark_paid(p_m, 'cs_' || p_m, 'pi_' || p_m, v_amount, 'EUR');
end $$;

insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000d3'), ('00000000-0000-0000-0000-0000000000e3'), ('00000000-0000-0000-0000-0000000000d4');
insert into public.profiles (id, role, first_name, city_id, country) values
  ('00000000-0000-0000-0000-0000000000d3', 'owner', 'Diane', 'paris', 'FR'),
  ('00000000-0000-0000-0000-0000000000d4', 'owner', 'Denis', 'paris', 'FR'),
  ('00000000-0000-0000-0000-0000000000e3', 'sitter', 'Eva', 'paris', 'FR');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-0000000000e3', 30, 48.86, 2.35, '{dog}', '{dogLarge}');
insert into public.sitter_services (sitter_id, type, daily_rates) values ('00000000-0000-0000-0000-0000000000e3', 'boarding', '{"dogLarge":2340}');
insert into public.pets (id, owner_id, name, species, breed_id, weight_kg) values
  ('00000000-0000-0000-0000-00000000f003', '00000000-0000-0000-0000-0000000000d3', 'Rex', 'dog', 'dog-golden-retriever', 28),
  ('00000000-0000-0000-0000-00000000f004', '00000000-0000-0000-0000-0000000000d4', 'Oslo', 'dog', 'dog-golden-retriever', 28);
update private.app_settings set value = 'true' where key = 'payments_required';
create table public._k (k text primary key, v text);

-- A. The Pet Sitter closes: a mission to come (paid) and one in progress.
do $$
declare
  o text := '00000000-0000-0000-0000-0000000000d3'; s text := '00000000-0000-0000-0000-0000000000e3';
  m1 uuid; m2 uuid; v_code text; r jsonb;
begin
  m1 := pg_temp.mission(o, '00000000-0000-0000-0000-00000000f003', s, current_date + 20, 2);
  perform pg_temp.pay(m1, o);
  m2 := pg_temp.mission(o, '00000000-0000-0000-0000-00000000f003', s, current_date, 3);
  perform pg_temp.pay(m2, o);
  select dropoff_code into v_code from public.mission_codes where mission_id = m2;
  perform pg_temp.act(s); set local role authenticated;
  perform public.enter_dropoff_code(m2, v_code);
  r := public.close_my_account();
  reset role;
  assert r ->> 'status' = 'wallet_pending', 'the pro rata of the mission in progress must reach the sitter first: ' || r;
  assert (r ->> 'missions_closed')::int = 2;
  assert (select status from public.missions where id = m1) = 'cancelled' and (select cancelled_by from public.missions where id = m1) = 'sitter';
  assert (select closed_by_account from public.missions where id = m1) = 'sitter', 'the owner is alerted';
  assert (select b.status from public.booking_requests b join public.missions m on m.request_id = b.id where m.id = m1) = 'cancelled';
  assert (select amount_cents from private.stripe_jobs where mission_id = m1 and kind = 'refund') = 6300, 'refunded in full, fee included';
  assert (select end_reason from public.missions where id = m2) = 'early_sitter';
  assert (select amount_cents from private.stripe_jobs where mission_id = m2 and kind = 'refund') = 4000 + 300, 'unused days and fee back';
  assert exists (select 1 from public.sitter_profiles where id = s::uuid), 'not closed while money is due';

  -- The transfer is made: now the account closes; the records stay, anonymous.
  perform public.stripe_job_done((select id from private.stripe_jobs where mission_id = m2 and kind = 'transfer'), 'tr_x');
  update public.wallet_entries set status = 'paid_out' where sitter_id = s::uuid and status = 'available';
  perform pg_temp.act(s); set local role authenticated;
  r := public.close_my_account();
  reset role;
  assert r ->> 'status' = 'closed', r::text;
  assert not exists (select 1 from public.sitter_profiles where id = s::uuid), 'sitter profile deleted';
  assert (select deleted_at is not null and first_name = 'Compte supprimé' and handle like 'Membre%' from public.profiles where id = s::uuid);
  assert (select count(*) from public.missions where sitter_id = s::uuid) = 2, 'missions kept for the owner and the accounts';
  assert exists (select 1 from private.stripe_jobs where mission_id = m1 and kind = 'refund' and status = 'pending'), 'refund still to run';
  raise notice 'close account (sitter): missions cancelled (full refund) or ended pro rata, money first, records kept anonymous';
end $$;

-- B. The Owner closes: the cancellation rules apply (75 %% five days before, fee kept); open requests end.
do $$
declare
  o text := '00000000-0000-0000-0000-0000000000d4'; s text := '00000000-0000-0000-0000-0000000000c1';
  m1 uuid; v_open text; r jsonb;
begin
  m1 := pg_temp.mission(o, '00000000-0000-0000-0000-00000000f004', s, current_date + 5, 2);
  perform pg_temp.pay(m1, o);
  perform pg_temp.act(o); set local role authenticated;
  v_open := public.create_booking_request(array['00000000-0000-0000-0000-00000000f004']::uuid[], 'boarding', current_date + 47, 2,
    array[s]::uuid[], 6000);
  r := public.close_my_account();
  reset role;
  assert r ->> 'status' = 'closed', r::text;
  assert (select cancelled_by from public.missions where id = m1) = 'owner' and (select closed_by_account from public.missions where id = m1) = 'owner';
  assert (select amount_cents from private.stripe_jobs where mission_id = m1 and kind = 'refund') = 4500, '75 %% of the price, fee kept';
  assert (select status from public.booking_requests where id = v_open) = 'cancelled', 'open request ended';
  assert not exists (select 1 from public.pets where owner_id = o::uuid), 'pets deleted';
  delete from auth.users where id = o::uuid;
  assert exists (select 1 from public.missions where id = m1), 'deleting the sign-in keeps the records';
  raise notice 'close account (owner): cancellation rules applied, open requests ended, pets deleted, sign-in deletable';
end $$;

update private.app_settings set value = 'false' where key = 'payments_required';
drop table public._k;
