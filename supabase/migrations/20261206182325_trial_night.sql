-- « Nuit d'essai » (founder's decision of 06/12/2026, mockups approved the same day), boarding only:
--  * the Owner asks for a trial night 2 to 14 days before the stay and proposes a price for it (0 = free);
--  * offers.trial_cents carries that price (null = no trial night in this offer); offers.price_cents stays the TOTAL
--    (stay + extras + trial night), so fees, commission, payment and wallet rules apply unchanged;
--  * the Pet Sitter accepts, counters both prices, offers the trial night (0 €, counted on their profile) or accepts
--    without it; the trial night blocks their agenda like a stay;
--  * after the night, the Pet Sitter sends a « Bilan de la nuit d'essai » (no photo) and the Owner chooses
--    « On continue » or « Annuler la garde »: until « On continue », cancelling by the Owner refunds 100 % of the stay
--    and the trial night already spent stays paid to the Pet Sitter; after it, the usual brackets apply to the stay.

alter table public.booking_requests add column trial_date date;
alter table public.offers add column trial_cents integer check (trial_cents between 0 and 100000);
alter table public.missions
  add column trial_date date,
  add column trial_cents integer check (trial_cents between 0 and 100000),
  add column trial_status text check (trial_status in ('pending', 'continued'));
alter table public.sitter_profiles add column free_trials integer not null default 0;

-- Written by the server only (the badge « Nuit d'essai offerte » must be earned).
create or replace function private.protect_free_trials()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_server() then return new; end if;
  new.free_trials := case when tg_op = 'INSERT' then 0 else old.free_trials end;
  return new;
end;
$$;
create trigger a02_protect_free_trials before insert or update on public.sitter_profiles
  for each row execute function private.protect_free_trials();

-- A trial night: boarding only, 2 to 14 days before the start, not in the past.
create or replace function private.check_trial(p_service text, p_start date, p_trial date, p_cents integer)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_trial is null then
    if p_cents is not null then raise exception 'INVALID_TRIAL'; end if;
    return;
  end if;
  if p_service <> 'boarding' then raise exception 'TRIAL_BOARDING_ONLY'; end if;
  if p_cents is null or p_cents not between 0 and 100000 then raise exception 'INVALID_TRIAL'; end if;
  if p_trial < p_start - 14 or p_trial > p_start - 2 or p_trial <= current_date then raise exception 'INVALID_TRIAL_DATE'; end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Requests and answers with a trial night.
-- ---------------------------------------------------------------------------------------------------------------
drop function public.create_booking_request(uuid[], text, date, integer, uuid[], integer, text, jsonb, jsonb);
create function public.create_booking_request(
  p_pet_ids uuid[],
  p_service text,
  p_start_date date,
  p_days integer,
  p_sitter_ids uuid[],
  p_proposed_cents integer default null,
  p_note text default null,
  p_extras jsonb default '[]',
  p_extra_prices jsonb default '{}',
  p_trial_date date default null,
  p_trial_cents integer default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_owner public.profiles;
  v_floor integer;
  v_id text;
  v_sitter uuid;
  v_price integer;
  v_currency text;
  v_extras jsonb := private.clean_extras(p_extras);
  v_thread_extras jsonb;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_owner from public.profiles where id = v_uid;
  if v_owner.role is distinct from 'owner' then raise exception 'FORBIDDEN'; end if;
  if p_service not in ('boarding', 'homeVisits', 'dogWalking') then raise exception 'INVALID_SERVICE'; end if;
  if p_days is null or p_days not between 1 and 30 then raise exception 'INVALID_DAYS'; end if;
  if p_start_date < current_date then raise exception 'INVALID_DATE'; end if;
  if coalesce(cardinality(p_pet_ids), 0) = 0 then raise exception 'NO_PETS'; end if;
  if coalesce(cardinality(p_sitter_ids), 0) not between 1 and 10 then raise exception 'INVALID_SITTERS'; end if;
  if (select count(*) from public.pets where id = any (p_pet_ids) and owner_id = v_uid) <> cardinality(p_pet_ids) then
    raise exception 'FORBIDDEN';
  end if;
  if p_service = 'dogWalking' and exists (select 1 from public.pets where id = any (p_pet_ids) and species <> 'dog') then
    raise exception 'INVALID_PETS';
  end if;
  perform private.check_trial(p_service, p_start_date, p_trial_date, p_trial_cents);
  perform private.extras_total(v_extras, p_extra_prices);

  v_floor := private.request_floor_cents(p_service, v_owner.country, p_pet_ids, p_days);
  if p_proposed_cents is not null and p_proposed_cents < v_floor then raise exception 'BELOW_MINIMUM'; end if;
  select currency into v_currency from public.pricing_config where country = v_owner.country;

  loop
    v_id := private.new_mission_code();
    begin
      insert into public.booking_requests (id, owner_id, service, start_date, days, country, currency, floor_cents, note, extras, trial_date)
      values (v_id, v_uid, p_service, p_start_date, p_days, v_owner.country, v_currency, v_floor, nullif(trim(p_note), ''), v_extras, p_trial_date);
      exit;
    exception when unique_violation then
      -- extremely rare collision: draw another code
    end;
  end loop;

  insert into public.request_pets (request_id, pet_id) select v_id, unnest(p_pet_ids);

  foreach v_sitter in array (select array_agg(distinct s) from unnest(p_sitter_ids) s) loop
    if v_sitter = v_uid then raise exception 'INVALID_SITTERS'; end if;
    if not exists (select 1 from public.sitter_services where sitter_id = v_sitter and type = p_service) then
      raise exception 'SITTER_SERVICE_UNAVAILABLE';
    end if;
    select coalesce(jsonb_agg(e), '[]'::jsonb) into v_thread_extras
    from jsonb_array_elements(v_extras) e
    where private.is_pro(v_sitter)
      and exists (select 1 from public.sitter_profiles sp where sp.id = v_sitter and (e ->> 'key') = any (sp.extras));
    v_price := coalesce(p_proposed_cents, private.listed_price_cents(v_sitter, p_service, v_owner.country, p_pet_ids, p_days));
    v_price := greatest(v_price, v_floor);
    insert into public.negotiation_threads (request_id, sitter_id, extras) values (v_id, v_sitter, v_thread_extras);
    insert into public.offers (request_id, sitter_id, by_party, price_cents, message, expires_at, extra_prices, trial_cents)
    values (v_id, v_sitter, 'owner',
            v_price + private.extras_total(v_thread_extras, p_extra_prices) + coalesce(p_trial_cents, 0),
            nullif(trim(p_note), ''), now() + interval '48 hours', private.pick_prices(v_thread_extras, p_extra_prices),
            case when p_trial_date is not null then p_trial_cents end);
  end loop;

  return v_id;
end;
$$;

-- Actions: accept · decline · counter (p_price_cents = the stay, p_trial_cents = the trial night, kept when null)
-- · accept_free_trial (the Pet Sitter offers the trial night: 0) · accept_without_trial (the deal without it).
drop function public.respond_to_offer(text, uuid, text, integer, text, jsonb);
create function public.respond_to_offer(
  p_request_id text,
  p_sitter_id uuid,
  p_action text,
  p_price_cents integer default null,
  p_message text default null,
  p_extra_prices jsonb default null,
  p_trial_cents integer default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_req public.booking_requests;
  v_thread public.negotiation_threads;
  v_offer public.offers;
  v_party text;
  v_trial integer;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;

  select * into v_req from public.booking_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;

  perform private.apply_expiry(p_request_id);
  select * into v_req from public.booking_requests where id = p_request_id;
  if v_req.status = 'locked' then raise exception 'REQUEST_LOCKED'; end if;
  if v_req.status <> 'open' then raise exception 'REQUEST_CLOSED'; end if;

  if v_req.owner_id = v_uid then
    v_party := 'owner';
  elsif p_sitter_id = v_uid then
    v_party := 'sitter';
  else
    raise exception 'FORBIDDEN';
  end if;

  select * into v_thread from public.negotiation_threads
  where request_id = p_request_id and sitter_id = p_sitter_id for update;
  if not found then raise exception 'UNKNOWN_SITTER'; end if;
  if v_thread.status <> 'negotiating' then raise exception 'THREAD_CLOSED'; end if;

  select * into v_offer from public.offers
  where request_id = p_request_id and sitter_id = p_sitter_id
  order by seq desc limit 1;
  if v_offer.status <> 'pending' or v_offer.by_party = v_party then raise exception 'NOT_YOUR_TURN'; end if;

  if p_action in ('accept_free_trial', 'accept_without_trial') then
    if v_offer.trial_cents is null or v_req.trial_date is null then raise exception 'NO_TRIAL'; end if;
    if p_action = 'accept_free_trial' and v_party <> 'sitter' then raise exception 'FORBIDDEN'; end if;
    update public.offers set
      price_cents = price_cents - trial_cents,
      trial_cents = case when p_action = 'accept_free_trial' then 0 end
    where id = v_offer.id;
    if p_action = 'accept_without_trial' then
      update public.booking_requests set trial_date = null where id = p_request_id;
    end if;
    select * into v_offer from public.offers where id = v_offer.id;
    p_action := 'accept';
  end if;

  if p_action = 'accept' then
    update public.offers set status = 'accepted' where id = v_offer.id;
    update public.negotiation_threads set status = 'agreed' where request_id = p_request_id and sitter_id = p_sitter_id;
    update public.offers set status = 'superseded'
      where request_id = p_request_id and sitter_id <> p_sitter_id and status = 'pending';
    update public.negotiation_threads set status = 'closed'
      where request_id = p_request_id and sitter_id <> p_sitter_id and status = 'negotiating';
    update public.booking_requests
      set status = 'locked', locked_sitter_id = p_sitter_id, locked_offer_id = v_offer.id, locked_at = now()
      where id = p_request_id;
    select * into v_req from public.booking_requests where id = p_request_id;
    insert into public.missions (request_id, owner_id, sitter_id, offer_id, price_cents, start_date, end_date,
                                 trial_date, trial_cents, trial_status)
    values (p_request_id, v_req.owner_id, p_sitter_id, v_offer.id, v_offer.price_cents,
            v_req.start_date, v_req.start_date + (case when v_req.service = 'dogWalking' then 0 else v_req.days - 1 end),
            case when v_offer.trial_cents is not null then v_req.trial_date end,
            case when v_req.trial_date is not null then v_offer.trial_cents end,
            case when v_req.trial_date is not null and v_offer.trial_cents is not null then 'pending' end);
    if v_req.trial_date is not null and v_offer.trial_cents = 0 then
      update public.sitter_profiles set free_trials = free_trials + 1 where id = p_sitter_id;
    end if;
    return 'locked';

  elsif p_action = 'decline' then
    update public.offers set status = 'declined' where id = v_offer.id;
    update public.negotiation_threads set status = 'declined' where request_id = p_request_id and sitter_id = p_sitter_id;
    update public.booking_requests r set status = 'expired'
      where r.id = p_request_id
        and not exists (select 1 from public.negotiation_threads t where t.request_id = r.id and t.status = 'negotiating');
    return 'declined';

  elsif p_action = 'counter' then
    if p_price_cents is null or p_price_cents <= 0 then raise exception 'INVALID_PRICE'; end if;
    if p_price_cents < v_req.floor_cents then raise exception 'BELOW_MINIMUM'; end if;
    v_trial := case when v_offer.trial_cents is not null then coalesce(p_trial_cents, v_offer.trial_cents) end;
    if v_trial is not null and v_trial not between 0 and 100000 then raise exception 'INVALID_TRIAL'; end if;
    if (select count(*) from public.offers
        where request_id = p_request_id and sitter_id = p_sitter_id and by_party = v_party) >= 3 then
      raise exception 'MAX_ROUNDS';
    end if;
    update public.offers set status = 'countered' where id = v_offer.id;
    insert into public.offers (request_id, sitter_id, by_party, price_cents, message, expires_at, extra_prices, trial_cents)
    values (p_request_id, p_sitter_id, v_party,
            p_price_cents + private.extras_total(v_thread.extras, coalesce(p_extra_prices, '{}'::jsonb)) + coalesce(v_trial, 0),
            nullif(trim(p_message), ''), now() + interval '48 hours',
            private.pick_prices(v_thread.extras, coalesce(p_extra_prices, '{}'::jsonb)), v_trial);
    return 'countered';
  end if;

  raise exception 'INVALID_ACTION';
end;
$$;

revoke execute on function public.create_booking_request(uuid[], text, date, integer, uuid[], integer, text, jsonb, jsonb, date, integer) from anon, public;
revoke execute on function public.respond_to_offer(text, uuid, text, integer, text, jsonb, integer) from anon, public;
grant execute on function public.create_booking_request(uuid[], text, date, integer, uuid[], integer, text, jsonb, jsonb, date, integer) to authenticated;
grant execute on function public.respond_to_offer(text, uuid, text, integer, text, jsonb, integer) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Agenda: the trial night is a night of boarding for the Pet Sitter.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function private.sitter_loads(p_sitter uuid, p_exclude text default null)
returns table (day date, boarding boolean, visits integer, walks integer)
language sql
stable
security definer
set search_path = ''
as $$
  with b as (
    select r.service, r.start_date,
           r.start_date + (case when r.service = 'dogWalking' then 0 else r.days - 1 end) as last_date,
           case when r.service = 'dogWalking' then r.days else 1 end as units
    from public.booking_requests r
    where r.id is distinct from p_exclude
      and (
        (r.locked_sitter_id = p_sitter and r.status = 'locked'
          and not exists (select 1 from public.missions m where m.request_id = r.id))
        or exists (select 1 from public.missions m where m.request_id = r.id and m.sitter_id = p_sitter
                     and m.status in ('pending_payment', 'confirmed', 'in_progress'))
      )
    union all
    -- Trial nights of deals still ahead (the day of the night itself).
    select 'boarding', r.trial_date, r.trial_date, 1
    from public.booking_requests r
    where r.id is distinct from p_exclude and r.trial_date is not null
      and r.locked_sitter_id = p_sitter and r.status = 'locked'
      and not exists (select 1 from public.missions m where m.request_id = r.id)
    union all
    select 'boarding', m.trial_date, m.trial_date, 1
    from public.missions m
    where m.sitter_id = p_sitter and m.request_id is distinct from p_exclude and m.trial_date is not null
      and m.status in ('pending_payment', 'confirmed')
  )
  select g::date, bool_or(b.service = 'boarding'),
         coalesce(sum(case when b.service = 'homeVisits' then b.units end), 0)::integer,
         coalesce(sum(case when b.service = 'dogWalking' then b.units end), 0)::integer
  from b, generate_series(b.start_date, b.last_date, interval '1 day') g
  group by g;
$$;
revoke all on function private.sitter_loads(uuid, text) from public, anon, authenticated;

create or replace function private.sitter_take_check(p_sitter uuid, p_request text, p_new boolean)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_req public.booking_requests;
  v_s public.sitter_profiles;
  v_pro boolean;
  v_last date;
  v_units integer;
begin
  select * into v_req from public.booking_requests where id = p_request;
  select * into v_s from public.sitter_profiles where id = p_sitter;
  if v_req.id is null or v_s.id is null then return null; end if;
  v_last := v_req.start_date + (case when v_req.service = 'dogWalking' then 0 else v_req.days - 1 end);
  v_units := case when v_req.service = 'dogWalking' then v_req.days else 1 end;
  if exists (select 1 from unnest(v_s.unavailable_dates) d where d between v_req.start_date and v_last) then
    return 'SITTER_UNAVAILABLE_DATES';
  end if;
  -- The trial night needs a free night too (holidays or anything already that day).
  if v_req.trial_date is not null and (
       v_req.trial_date = any (v_s.unavailable_dates)
       or exists (select 1 from private.sitter_loads(p_sitter, v_req.id) l where l.day = v_req.trial_date)) then
    return 'SITTER_UNAVAILABLE_DATES';
  end if;
  v_pro := private.is_pro(p_sitter);
  if v_pro and p_new then
    if v_req.start_date < current_date + v_s.min_notice_days then return 'SITTER_MIN_NOTICE'; end if;
    if exists (select 1 from generate_series(v_req.start_date, v_last, interval '1 day') g
               where extract(isodow from g)::smallint = any (v_s.weekly_off_days)) then
      return 'SITTER_DAY_OFF';
    end if;
  end if;
  if exists (
    select 1 from private.sitter_loads(p_sitter, v_req.id) l
    where l.day between v_req.start_date and v_last
      and (not v_pro
           or v_req.service = 'boarding'
           or l.boarding
           or (v_req.service = 'homeVisits' and l.visits + v_units > v_s.max_visits_per_day)
           or (v_req.service = 'dogWalking' and l.walks + v_units > v_s.max_walks_per_day))
  ) then
    return 'SITTER_UNAVAILABLE_DATES';
  end if;
  if v_pro and v_req.service = 'boarding' and v_s.boarding_gap_days > 0 and exists (
    select 1 from private.sitter_loads(p_sitter, v_req.id) l
    where l.boarding
      and (l.day between v_req.start_date - v_s.boarding_gap_days and v_req.start_date - 1
           or l.day between v_last + 1 and v_last + v_s.boarding_gap_days)
  ) then
    return 'SITTER_UNAVAILABLE_DATES';
  end if;
  return null;
end;
$$;
revoke all on function private.sitter_take_check(uuid, text, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Payment: before the trial night.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.stripe_checkout_quote(p_mission_id uuid, p_owner uuid)
returns table (
  price_cents integer, owner_fee_cents integer, amount_cents integer, currency text, country text,
  service text, start_date date, end_date date, sitter_handle text, request_id text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_r public.booking_requests;
  v_cfg public.pricing_config;
  v_fee integer;
begin
  select * into v_m from public.missions where id = p_mission_id;
  if not found or v_m.owner_id is distinct from p_owner then raise exception 'FORBIDDEN'; end if;
  if v_m.status <> 'pending_payment' then raise exception 'INVALID_STATUS'; end if;
  if exists (select 1 from public.mission_payments where mission_id = p_mission_id and status = 'paid') then
    raise exception 'ALREADY_PAID';
  end if;
  if v_m.end_date > current_date + 85 then raise exception 'PAYMENT_TOO_EARLY'; end if;
  if v_m.trial_date is not null and v_m.trial_date < current_date then raise exception 'TRIAL_DATE_PASSED'; end if;
  select * into v_r from public.booking_requests where id = v_m.request_id;
  select * into v_cfg from public.pricing_config where pricing_config.country = v_r.country;
  v_fee := round(v_m.price_cents * private.owner_fee_rate_for(p_owner, v_cfg))::integer;
  return query select
    v_m.price_cents, v_fee, v_m.price_cents + v_fee,
    v_r.currency, v_r.country, v_r.service::text, v_m.start_date, v_m.end_date,
    (select p.handle from public.profiles p where p.id = v_m.sitter_id),
    v_m.request_id;
end;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Cancellation. Until « On continue », the Owner gets 100 % of the stay back; the trial night stays paid to the
-- Pet Sitter once it has begun (before it, the usual brackets counted from the trial night). After « On continue »,
-- the usual brackets apply to the stay and the trial night (spent) is kept. The Pet Sitter who cancels refunds all.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function private.cancel_mission_as(p_mission_id uuid, p_by text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_trial integer;
  v_stay integer;
  v_stay_rate numeric;
  v_trial_rate numeric;
  v_retained integer := 0;
  v_currency text;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if v_m.status not in ('pending_payment', 'confirmed') then raise exception 'INVALID_STATUS'; end if;

  if v_m.status = 'confirmed' then
    v_trial := case when v_m.trial_date is not null then coalesce(v_m.trial_cents, 0) else 0 end;
    v_stay := v_m.price_cents - v_trial;
    if p_by = 'sitter' then
      v_stay_rate := 1.0;
      v_trial_rate := 1.0;
    else
      v_stay_rate := case when v_m.trial_status = 'pending' then 1.0
                          else private.cancellation_refund_rate(extract(epoch from (private.mission_start_at(v_m.start_date) - now())) / 3600) end;
      v_trial_rate := case when v_trial = 0 then 1.0
                           when now() >= private.mission_start_at(v_m.trial_date) then 0
                           else private.cancellation_refund_rate(extract(epoch from (private.mission_start_at(v_m.trial_date) - now())) / 3600) end;
    end if;
    v_retained := (v_stay - round(v_stay * v_stay_rate)) + (v_trial - round(v_trial * v_trial_rate));
    update public.missions set
      refund_cents = v_m.price_cents - v_retained,
      owner_fee_refund_cents = case when p_by = 'sitter' or v_m.owner_club then v_m.owner_fee_cents else 0 end,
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
  perform private.log_event(p_mission_id, 'cancelled', jsonb_build_object('by', p_by, 'cancellation_fee_cents', v_retained,
    'after_trial', v_m.trial_status = 'pending' and v_m.trial_date is not null and current_date >= v_m.trial_date));
end;
$$;
revoke execute on function private.cancel_mission_as(uuid, text, text) from public, anon, authenticated;

-- A Pet Sitter who stops during the stay: pro rata of the stay; the trial night stays paid.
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
  v_trial integer;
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
  v_trial := case when v_m.trial_date is not null then coalesce(v_m.trial_cents, 0) else 0 end;
  if p_reason = 'early_sitter' then
    v_charged := v_trial + round((v_m.price_cents - v_trial)::numeric * v_days_done / v_req.days);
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
revoke execute on function private.settle_mission_end(uuid, text) from public, anon, authenticated;

-- The stay begins (drop-off code or « Commencer la mission »): the Owner has continued.
create or replace function private.trial_continues_on_start()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'in_progress' and old.status is distinct from 'in_progress' and new.trial_status = 'pending' then
    new.trial_status := 'continued';
  end if;
  return new;
end;
$$;
create trigger a20_trial_continues before update of status on public.missions
  for each row execute function private.trial_continues_on_start();

-- ---------------------------------------------------------------------------------------------------------------
-- « Bilan de la nuit d'essai » (no photo) and the Owner's choice.
-- ---------------------------------------------------------------------------------------------------------------
create table public.trial_night_reports (
  mission_id uuid primary key references public.missions (id) on delete cascade,
  sitter_id uuid references public.profiles (id) on delete set null,
  slept text not null check (slept in ('well', 'some', 'badly')),
  ate text not null check (ate in ('all', 'some', 'nothing')),
  mood text not null check (mood in ('calm', 'playful', 'anxious', 'adapting')),
  comment text check (char_length(comment) <= 600),
  created_at timestamptz not null default now()
);
alter table public.trial_night_reports enable row level security;
create policy trial_night_reports_read on public.trial_night_reports for select to authenticated
  using ((select private.is_mission_party(mission_id)));
grant select on public.trial_night_reports to authenticated;
create trigger a00_sanitize before insert or update on public.trial_night_reports
  for each row execute function private.sanitize_row('comment:multi');

create or replace function public.submit_trial_report(
  p_mission_id uuid, p_slept text, p_ate text, p_mood text, p_comment text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if not found or v_m.sitter_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if v_m.trial_date is null then raise exception 'NO_TRIAL'; end if;
  if v_m.status <> 'confirmed' or v_m.trial_status is distinct from 'pending' then raise exception 'INVALID_STATUS'; end if;
  if current_date < v_m.trial_date then raise exception 'TRIAL_NOT_YET'; end if;
  if exists (select 1 from public.trial_night_reports where mission_id = p_mission_id) then raise exception 'TRIAL_REPORT_SENT'; end if;
  insert into public.trial_night_reports (mission_id, sitter_id, slept, ate, mood, comment)
  values (p_mission_id, v_m.sitter_id, p_slept, p_ate, p_mood, nullif(trim(p_comment), ''));
  perform private.log_event(p_mission_id, 'trial_report', '{}');
end;
$$;

create or replace function public.continue_after_trial(p_mission_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if not found or v_m.owner_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if v_m.trial_date is null then raise exception 'NO_TRIAL'; end if;
  if v_m.status <> 'confirmed' or v_m.trial_status is distinct from 'pending' then raise exception 'INVALID_STATUS'; end if;
  if current_date < v_m.trial_date then raise exception 'TRIAL_NOT_YET'; end if;
  update public.missions set trial_status = 'continued' where id = p_mission_id;
  perform private.log_event(p_mission_id, 'trial_continued', '{}');
end;
$$;

revoke execute on function public.submit_trial_report(uuid, text, text, text, text) from anon, public;
revoke execute on function public.continue_after_trial(uuid) from anon, public;
grant execute on function public.submit_trial_report(uuid, text, text, text, text) to authenticated;
grant execute on function public.continue_after_trial(uuid) to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'trial_night_reports') then
    alter publication supabase_realtime add table public.trial_night_reports;
  end if;
end $$;
