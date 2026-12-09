-- Owner Club: free cancellation up to 24 h before the start (founder's decision, 09/12/2026). A member who paid the
-- mission as a Club member (missions.owner_club) and cancels 24 h or more before the start (or before the trial
-- night) is refunded 100 % of the service price; the Pet Sitter receives no cancellation fee in that case. Under 24 h,
-- the member pays 75 % (25 % refunded). 4PetsGo keeps its service fee whenever the Owner cancels, Club or not (it
-- covers the card fees Stripe does not give back on a refund; replaces « fee refunded to a member who cancels »).
-- Everyone else keeps the brackets of 06/12/2026 (100 / 75 / 50 / 0 %).
drop function if exists private.cancellation_refund_rate(numeric);
create or replace function private.cancellation_refund_rate(p_hours_before_start numeric, p_owner_club boolean)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when p_owner_club and p_hours_before_start >= 24 then 1.0
    when p_owner_club then 0.25
    when p_hours_before_start > 7 * 24 then 1.0
    when p_hours_before_start >= 72 then 0.75
    when p_hours_before_start >= 24 then 0.5
    else 0
  end;
$$;
revoke execute on function private.cancellation_refund_rate(numeric, boolean) from public, anon, authenticated;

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
                          else private.cancellation_refund_rate(extract(epoch from (private.mission_start_at(v_m.start_date) - now())) / 3600, v_m.owner_club) end;
      v_trial_rate := case when v_trial = 0 then 1.0
                           when now() >= private.mission_start_at(v_m.trial_date) then 0
                           else private.cancellation_refund_rate(extract(epoch from (private.mission_start_at(v_m.trial_date) - now())) / 3600, v_m.owner_club) end;
    end if;
    v_retained := (v_stay - round(v_stay * v_stay_rate)) + (v_trial - round(v_trial * v_trial_rate));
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
  perform private.log_event(p_mission_id, 'cancelled', jsonb_build_object('by', p_by, 'cancellation_fee_cents', v_retained,
    'after_trial', v_m.trial_status = 'pending' and v_m.trial_date is not null and current_date >= v_m.trial_date));
end;
$$;
revoke execute on function private.cancel_mission_as(uuid, text, text) from public, anon, authenticated;
