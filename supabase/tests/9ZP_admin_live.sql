-- Admin reorganized (19/12/2026): live pulses read only by the admin, growth per day / month / year (deleted pets
-- and ended subscriptions included), subscriptions monthly / annual, marketing and tips apart from mission money.
create or replace function pg_temp.act(p_uid text, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
end $$;

do $$
declare
  v_admin text := '00000000-0000-0000-0000-00000000ad03';
  v_owner text := '00000000-0000-0000-0000-0000000000a1';
  v_pet uuid;
  v_out jsonb;
  v_n integer;
  v_today jsonb;
  v_since bigint := (select coalesce(max(id), 0) from public.admin_pulses);
begin
  insert into private.admins (user_id) values (v_admin::uuid) on conflict do nothing;

  -- A pet added then removed: two pulses, with the species and the Owner's country.
  insert into public.pets (owner_id, name, species, breed_id)
    values (v_owner::uuid, 'Pulse', 'cat', (select id from public.breeds where species = 'cat' limit 1)) returning id into v_pet;
  delete from public.pets where id = v_pet;
  assert (select count(*) from public.admin_pulses where kind in ('pet_added', 'pet_removed') and detail = 'cat'
          and member_id = v_owner::uuid and id > v_since) = 2, 'pet pulses';
  assert (select country from public.admin_pulses where kind = 'pet_removed' order by id desc limit 1) is not null, 'country';

  -- Club monthly, then cancelled: a start and an end.
  perform public.club_sync_subscription(v_owner::uuid, 'stripe', 'monthly', 'EUR', 'active', now() + interval '1 month', false, 'sub_live');
  assert (select plan from public.owner_subscriptions where profile_id = v_owner::uuid) = 'monthly';
  assert exists (select 1 from public.admin_pulses where kind = 'club_started' and detail = 'monthly' and member_id = v_owner::uuid);

  -- Members and the admin without the second factor read no pulse.
  perform pg_temp.act(v_owner, 'aal2'); set local role authenticated;
  assert (select count(*) from public.admin_pulses) = 0, 'member reads pulses';
  begin perform public.admin_growth('day', null); assert false, 'member growth';
  exception when raise_exception then assert sqlerrm = 'ADMIN_REQUIRED', sqlerrm; end;
  begin perform public.admin_tips_export(current_date - 30, current_date, null); assert false, 'member tips';
  exception when raise_exception then assert sqlerrm = 'ADMIN_REQUIRED', sqlerrm; end;
  reset role;
  perform pg_temp.act(v_admin, 'aal1'); set local role authenticated;
  assert (select count(*) from public.admin_pulses) = 0, 'aal1 reads pulses';
  begin perform public.admin_marketing(30, null); assert false, 'aal1 marketing';
  exception when raise_exception then assert sqlerrm = 'MFA_REQUIRED', sqlerrm; end;
  reset role;

  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  assert (select count(*) from public.admin_pulses) > 0, 'admin reads pulses';

  -- Growth: 30 days, 12 months, 5 years; today has the removed pet and the Club start.
  v_out := public.admin_growth('day', null);
  assert jsonb_array_length(v_out -> 'points') = 30, 'days';
  v_today := v_out -> 'points' -> 29;
  assert v_today ->> 'at' = to_char(now(), 'YYYY-MM-DD'), v_today::text;
  assert (v_today ->> 'pets_removed')::int >= 1 and (v_today ->> 'club_monthly')::int >= 1, v_today::text;
  assert (v_out -> 'species_removed' ->> 'cat')::int >= 1;
  assert (v_out -> 'totals' ->> 'club_monthly')::int >= 1 and (v_out -> 'totals' ->> 'mrr_cents')::int >= 990, v_out -> 'totals';
  assert jsonb_array_length(public.admin_growth('month', null) -> 'points') = 12;
  assert jsonb_array_length(public.admin_growth('year', 'FR') -> 'points') = 5;
  -- The history includes the members who signed up before the pulses existed.
  assert (select sum((p ->> 'owners')::int) from jsonb_array_elements(public.admin_growth('year', null) -> 'points') p) >= 2;

  -- Latest subscriptions with the member's public @.
  v_out := public.admin_recent(array['club_started', 'club_ended', 'pro_started', 'pro_ended'], 5);
  assert v_out -> 0 ->> 'kind' = 'club_started' and v_out -> 0 ->> 'handle' is not null, v_out::text;
  assert v_out::text !~* '(@[a-z]+\.|first_name|email)', 'no personal data';
  reset role;

  perform public.club_sync_subscription(v_owner::uuid, 'stripe', 'monthly', 'EUR', 'canceled', now(), false, 'sub_live');
  assert exists (select 1 from public.admin_pulses where kind = 'club_ended' and member_id = v_owner::uuid);

  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  assert (public.admin_growth('day', null) -> 'totals' ->> 'ended_30d')::int >= 1;

  -- Marketing: signups by provider, activation, basket, cities.
  v_out := public.admin_marketing(null, null);
  assert jsonb_typeof(v_out -> 'cities') = 'array' and jsonb_array_length(v_out -> 'cities') >= 1, v_out::text;
  assert (v_out -> 'providers' ->> 'email')::int >= 1 and v_out ? 'activation' and v_out ? 'basket';

  reset role;
  -- A 10 € tip paid on a completed mission: a pulse, and its own numbers apart from the mission money.
  insert into public.mission_tips (mission_id, owner_id, sitter_id, amount_cents, fee_cents, net_cents, currency)
    select id, owner_id, sitter_id, 1000, 75, 925, 'EUR' from public.missions
    where status = 'completed' and not exists (select 1 from public.mission_tips t where t.mission_id = missions.id) limit 1;
  update public.mission_tips set status = 'paid', paid_at = now() where status = 'open' and amount_cents = 1000;
  assert exists (select 1 from public.admin_pulses where kind = 'tip_paid' and id > v_since), 'tip pulse';
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  v_out := public.admin_tips(null, null);
  assert (v_out ->> 'tips')::int = 1 and (v_out -> 'presets' ->> '1000')::int = 1, v_out::text;
  assert (v_out -> 'money' -> 'EUR' ->> 'net')::int = 925 and (v_out -> 'money' -> 'EUR' ->> 'fees')::int = 75, v_out::text;
  assert (v_out ->> 'with_tip')::int = 1 and (v_out ->> 'waiting_transfer')::int = 1, v_out::text;
  v_n := jsonb_array_length(public.admin_tips_export(current_date - 30, current_date, null));
  assert v_n >= 1, 'tips export';
  assert public.admin_tips_export(current_date - 30, current_date, null) -> 0 ? 'fee';

  -- What moved to admin_growth left the older functions.
  assert not (public.admin_dashboard(null, null) ? 'subscriptions'), 'dashboard subscriptions';
  assert not (public.admin_insights(null, null) ? 'subscriptions_mrr_cents'), 'insights mrr';
  reset role;
  raise notice 'admin live: pulses read by the admin only, growth per day / month / year, subscriptions, marketing, tips apart';
end $$;
