-- 4PetsGo — closing an account (founder's rules of 02/12/2026).
--  * Pet Sitter: missions not started are cancelled as a Pet Sitter cancellation (the Owner is refunded in full,
--    4PetsGo fee included); a mission in progress ends as a Pet Sitter withdrawal (pro rata, fee refunded).
--    Money still to be sent to the Pet Sitter must reach them first: the account closes only once it is transferred.
--  * Owner: the cancellation rules apply (refund by notice, 4PetsGo fee kept); a mission in progress ends as an
--    early pick-up by the Owner (no refund, the Pet Sitter is paid in full).
--  * The other party gets a priority alert (missions.closed_by_account).
--  * Records of missions and payments are kept (accounting obligations, and the other party's history): the
--    profile is anonymised instead of deleted, personal data, pets, photos and the sitter profile are deleted.
--    Deleting the sign-in (auth.users) no longer cascades to the profile (Edge Function `delete-account`).

alter table public.profiles add column deleted_at timestamptz;
alter table public.missions add column closed_by_account text check (closed_by_account in ('owner', 'sitter'));

-- The sign-in can be deleted without wiping the records the profile is part of.
do $$
declare c text;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.profiles'::regclass and contype = 'f' and confrelid = 'auth.users'::regclass
  loop
    execute format('alter table public.profiles drop constraint %I', c);
  end loop;
end;
$$;

-- Usernames stay frozen, except when the account is closed (the name is replaced by an anonymous one).
create or replace function private.assign_profile_handle()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.handle is null or new.handle = '' then
      new.handle := private.new_handle(new.first_name);
    elsif new.handle !~ '^[A-Za-z][A-Za-z0-9]{2,23}$' then
      raise exception 'HANDLE_INVALID';
    else
      perform pg_advisory_xact_lock(hashtext('handle:' || lower(new.handle)));
      if exists (select 1 from public.profiles where lower(handle) = lower(new.handle)) then
        raise exception 'HANDLE_TAKEN';
      end if;
    end if;
  elsif old.handle is not null and new.handle is distinct from old.handle
        and not (old.deleted_at is null and new.deleted_at is not null) then
    raise exception 'HANDLE_IMMUTABLE';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- The cancellation and end-of-mission rules, shared by the members' actions and the account closure.
-- ---------------------------------------------------------------------------
create or replace function private.cancel_mission_as(p_mission_id uuid, p_by text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_rate numeric;
  v_hours numeric;
  v_retained integer := 0;
  v_currency text;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if v_m.status not in ('pending_payment', 'confirmed') then raise exception 'INVALID_STATUS'; end if;

  if v_m.status = 'confirmed' then
    v_hours := extract(epoch from (private.mission_start_at(v_m.start_date) - now())) / 3600;
    v_rate := case when p_by = 'sitter' then 1.0 else private.cancellation_refund_rate(v_hours) end;
    v_retained := v_m.price_cents - round(v_m.price_cents * v_rate);
    update public.missions set
      refund_cents = v_m.price_cents - v_retained,
      owner_fee_refund_cents = case when p_by = 'sitter' then v_m.owner_fee_cents else 0 end,
      cancellation_fee_cents = v_retained,
      sitter_earned_cents = v_retained - round(v_retained * v_m.sitter_commission_rate)
    where id = p_mission_id;
    if v_retained > 0 then
      select r.currency into v_currency from public.booking_requests r where r.id = v_m.request_id;
      insert into public.wallet_entries (sitter_id, mission_id, amount_cents, currency, status, available_at)
      values (v_m.sitter_id, v_m.id, v_retained - round(v_retained * v_m.sitter_commission_rate), v_currency, 'available', now());
    end if;
  end if;

  update public.missions set status = 'cancelled', cancelled_by = p_by, cancelled_at = now(), cancel_reason = left(coalesce(p_reason, ''), 400)
  where id = p_mission_id;
  perform private.log_event(p_mission_id, 'cancelled', jsonb_build_object('by', p_by, 'cancellation_fee_cents', v_retained));
end;
$$;

create or replace function public.cancel_mission(p_mission_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if not found or (select auth.uid()) not in (v_m.owner_id, v_m.sitter_id) then raise exception 'FORBIDDEN'; end if;
  perform private.cancel_mission_as(p_mission_id, case when (select auth.uid()) = v_m.owner_id then 'owner' else 'sitter' end, p_reason);
end;
$$;

-- End of a mission in progress: 'completed' or 'early_owner' (full price), 'early_sitter' (pro rata, fee refunded).
create or replace function private.settle_mission_end(p_mission_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_req public.booking_requests;
  v_days_done integer;
  v_charged integer;
  v_earned integer;
  v_owner_club boolean;
  v_first boolean;
  v_points integer;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if v_m.status <> 'in_progress' then raise exception 'INVALID_STATUS'; end if;
  select * into v_req from public.booking_requests where id = v_m.request_id;
  v_days_done := least(v_req.days, greatest(1, (current_date - v_m.start_date) + 1));
  if p_reason = 'early_sitter' then
    v_charged := round(v_m.price_cents::numeric * v_days_done / v_req.days);
  else
    v_charged := v_m.price_cents;
  end if;
  v_earned := v_charged - round(v_charged * v_m.sitter_commission_rate);

  update public.missions set
    status = 'completed', ended_at = now(), end_reason = p_reason, days_done = v_days_done,
    charged_cents = v_charged, refund_cents = v_m.price_cents - v_charged, sitter_earned_cents = v_earned,
    owner_fee_refund_cents = case when p_reason = 'early_sitter' then v_m.owner_fee_cents else 0 end
  where id = p_mission_id;
  update public.wallet_entries set amount_cents = v_earned, status = 'available', available_at = now()
  where mission_id = p_mission_id;
  update public.mission_codes set pickup_code = null where mission_id = p_mission_id;

  if p_reason <> 'early_sitter' then
    select owner_club into v_owner_club from public.profiles where id = v_m.owner_id;
    select completed_missions = 0 into v_first from public.sitter_profiles where id = v_m.sitter_id;
    v_points := round((30 + case when v_first then 20 else 0 end) * case when v_owner_club then 1.5 else 1 end);
    insert into public.paw_points_ledger (sitter_id, mission_id, points, reason) values (v_m.sitter_id, v_m.id, v_points, 'mission_completed')
    on conflict do nothing;
    update public.sitter_profiles set paw_points = paw_points + v_points, completed_missions = completed_missions + 1
    where id = v_m.sitter_id;
  end if;

  perform private.log_event(p_mission_id, 'completed',
    jsonb_build_object('reason', p_reason, 'days_done', v_days_done, 'refund_cents', v_m.price_cents - v_charged));
end;
$$;

create or replace function public.enter_pickup_code(p_mission_id uuid, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_c public.mission_codes;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if not found or v_m.owner_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if v_m.status <> 'in_progress' then raise exception 'INVALID_STATUS'; end if;
  select * into v_c from public.mission_codes where mission_id = p_mission_id for update;
  if v_c.pickup_code is null then raise exception 'NO_PICKUP_CODE'; end if;
  if v_c.pickup_attempts >= 5 then return 'locked_out'; end if;
  if trim(p_code) <> v_c.pickup_code then
    update public.mission_codes set pickup_attempts = pickup_attempts + 1 where mission_id = p_mission_id;
    return 'invalid';
  end if;
  perform private.settle_mission_end(p_mission_id, v_c.pickup_reason);
  return 'completed';
end;
$$;

revoke execute on function private.cancel_mission_as(uuid, text, text) from public, anon, authenticated;
revoke execute on function private.settle_mission_end(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Closing my account. Returns {status: 'wallet_pending', pending_cents, currency} while money must still reach
-- the Pet Sitter, or {status: 'closed', missions_closed}. Safe to call again.
-- ---------------------------------------------------------------------------
create or replace function private.sitter_money_to_send(p_uid uuid)
returns table (cents bigint, currency text)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(amount_cents), 0), min(currency)
  from public.wallet_entries where sitter_id = p_uid and status = 'available' and amount_cents > 0;
$$;

create or replace function public.close_my_account()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_cents bigint;
  v_currency text;
  v_m public.missions;
  v_by text;
  v_n integer := 0;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if exists (select 1 from public.profiles where id = v_uid and deleted_at is not null) then
    return jsonb_build_object('status', 'closed', 'missions_closed', 0);
  end if;

  -- Money the Pet Sitter has earned must reach them before anything else.
  select cents, currency into v_cents, v_currency from private.sitter_money_to_send(v_uid);
  if v_cents > 0 then
    return jsonb_build_object('status', 'wallet_pending', 'pending_cents', v_cents, 'currency', v_currency);
  end if;

  -- Open requests and negotiations end.
  update public.offers o set status = 'superseded'
  from public.booking_requests r
  where o.request_id = r.id and o.status = 'pending' and r.status = 'open' and (r.owner_id = v_uid or o.sitter_id = v_uid);
  update public.negotiation_threads t set status = 'closed'
  from public.booking_requests r
  where t.request_id = r.id and t.status = 'negotiating' and (r.owner_id = v_uid or t.sitter_id = v_uid);
  update public.booking_requests set status = 'cancelled' where owner_id = v_uid and status = 'open';

  -- Missions not finished: the rules of a cancellation, or of an early end.
  for v_m in
    select * from public.missions
    where (owner_id = v_uid or sitter_id = v_uid) and status in ('pending_payment', 'confirmed', 'in_progress')
    order by created_at
  loop
    v_by := case when v_m.sitter_id = v_uid then 'sitter' else 'owner' end;
    update public.missions set closed_by_account = v_by where id = v_m.id;
    if v_m.status = 'in_progress' then
      perform private.settle_mission_end(v_m.id, case when v_by = 'sitter' then 'early_sitter' else 'early_owner' end);
    else
      perform private.cancel_mission_as(v_m.id, v_by, 'account_closed');
    end if;
    v_n := v_n + 1;
  end loop;

  -- A mission in progress just paid the Pet Sitter: that money must reach them first (missions stay closed).
  select cents, currency into v_cents, v_currency from private.sitter_money_to_send(v_uid);
  if v_cents > 0 then
    return jsonb_build_object('status', 'wallet_pending', 'pending_cents', v_cents, 'currency', v_currency, 'missions_closed', v_n);
  end if;

  -- Personal data goes; the records stay with an anonymous name.
  delete from public.photo_likes where member_id = v_uid;
  delete from public.pets where owner_id = v_uid;
  delete from public.sitter_profiles where id = v_uid;
  delete from public.personal_details where id = v_uid;
  update public.profiles set
    deleted_at = now(),
    first_name = 'Compte supprimé',
    handle = 'Membre' || left(md5(v_uid::text), 12),
    avatar_path = null,
    owner_club = false
  where id = v_uid;
  return jsonb_build_object('status', 'closed', 'missions_closed', v_n);
end;
$$;
revoke execute on function public.close_my_account() from anon, public;
grant execute on function public.close_my_account() to authenticated;
revoke execute on function private.sitter_money_to_send(uuid) from public, anon, authenticated;
