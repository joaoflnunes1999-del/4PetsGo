-- Agenda Pro: several visits and walks a day up to the sitter's capacity (stays stay one at a time), weekly days
-- off, a pause between stays, a minimum notice; the lock re-checks the days; the demand map is Pro only.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
create or replace function pg_temp.req(p_id text, p_owner uuid, p_service text, p_start date, p_days int) returns void language sql as $$
  insert into public.booking_requests (id, owner_id, service, start_date, days, country, currency, floor_cents)
  values (p_id, p_owner, p_service, p_start, p_days, 'FR', 'EUR', 6000);
$$;
create or replace function pg_temp.offer(p_request text, p_sitter uuid) returns text language plpgsql as $$
begin
  insert into public.negotiation_threads (request_id, sitter_id) values (p_request, p_sitter);
  return null;
exception when raise_exception then return sqlerrm;
end $$;
create or replace function pg_temp.lock(p_request text, p_sitter uuid) returns text language plpgsql as $$
begin
  update public.booking_requests set status = 'locked', locked_sitter_id = p_sitter, locked_at = now() where id = p_request;
  return null;
exception when raise_exception then return sqlerrm;
end $$;
do $$
declare
  v_owner uuid := '00000000-0000-0000-0000-00000000a901';
  v_pro uuid := '00000000-0000-0000-0000-00000000a902';
  v_free uuid := '00000000-0000-0000-0000-00000000a903';
  v_near uuid := '00000000-0000-0000-0000-00000000a904';
  d date := current_date + 20;
  v_n integer;
begin
  insert into auth.users (id) values (v_owner), (v_pro), (v_free), (v_near);
  insert into public.profiles (id, role, first_name, city_id, country) values
    (v_owner, 'owner', 'Anne', 'paris', 'FR'), (v_pro, 'sitter', 'Paul', 'paris', 'FR'),
    (v_free, 'sitter', 'Lise', 'paris', 'FR'), (v_near, 'sitter', 'Marc', 'paris', 'FR');
  insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
    (v_pro, 30, 48.86, 2.35, '{dog}', '{dogMedium}'), (v_free, 30, 48.86, 2.35, '{dog}', '{dogMedium}'),
    (v_near, 30, 48.87, 2.36, '{dog}', '{dogMedium}');
  perform public.pro_sync_subscription(v_pro, 'stripe', 'monthly', 'EUR', 'active', now() + interval '30 days', false, 'sub_agenda');

  -- The sitter sets their capacity (their own row).
  perform pg_temp.act(v_pro::text); set local role authenticated;
  update public.sitter_profiles set max_visits_per_day = 2, max_walks_per_day = 3 where id = v_pro;
  reset role;
  assert (select max_visits_per_day from public.sitter_profiles where id = v_pro) = 2, 'capacity saved';

  -- Free sitter: one visit takes the day.
  perform pg_temp.req('4PG-AGFAAB', v_owner, 'homeVisits', d, 1);
  perform pg_temp.req('4PG-AGFAAC', v_owner, 'homeVisits', d, 1);
  assert pg_temp.offer('4PG-AGFAAB', v_free) is null;
  assert pg_temp.lock('4PG-AGFAAB', v_free) is null;
  assert pg_temp.offer('4PG-AGFAAC', v_free) = 'SITTER_UNAVAILABLE_DATES', 'free sitter: the day is taken';

  -- Pro: two visits fit, the third does not.
  perform pg_temp.req('4PG-AGPVAB', v_owner, 'homeVisits', d, 1);
  perform pg_temp.req('4PG-AGPVAC', v_owner, 'homeVisits', d, 1);
  perform pg_temp.req('4PG-AGPVAD', v_owner, 'homeVisits', d, 1);
  assert pg_temp.offer('4PG-AGPVAB', v_pro) is null;
  assert pg_temp.offer('4PG-AGPVAC', v_pro) is null;
  assert pg_temp.offer('4PG-AGPVAD', v_pro) is null, 'not yet booked: the request can still reach the sitter';
  assert pg_temp.lock('4PG-AGPVAB', v_pro) is null;
  assert pg_temp.lock('4PG-AGPVAC', v_pro) is null, 'second visit fits';
  assert pg_temp.lock('4PG-AGPVAD', v_pro) = 'SITTER_UNAVAILABLE_DATES', 'third visit refused at lock';

  -- Walks counted by number of walks: 2 then 2 > 3.
  perform pg_temp.req('4PG-AGPWAB', v_owner, 'dogWalking', d, 2);
  perform pg_temp.req('4PG-AGPWAC', v_owner, 'dogWalking', d, 2);
  assert pg_temp.offer('4PG-AGPWAB', v_pro) is null;
  assert pg_temp.lock('4PG-AGPWAB', v_pro) is null;
  assert pg_temp.offer('4PG-AGPWAC', v_pro) = 'SITTER_UNAVAILABLE_DATES', 'walks over capacity';

  -- A stay needs empty days, even for a Pro.
  perform pg_temp.req('4PG-AGPBAB', v_owner, 'boarding', d - 1, 3);
  assert pg_temp.offer('4PG-AGPBAB', v_pro) = 'SITTER_UNAVAILABLE_DATES', 'no stay on a day with visits';

  -- Pause between two stays.
  update public.sitter_profiles set boarding_gap_days = 2 where id = v_pro;
  perform pg_temp.req('4PG-AGPBBB', v_owner, 'boarding', d + 10, 3);
  perform pg_temp.req('4PG-AGPBBC', v_owner, 'boarding', d + 14, 2);
  perform pg_temp.req('4PG-AGPBBD', v_owner, 'boarding', d + 15, 2);
  assert pg_temp.offer('4PG-AGPBBB', v_pro) is null;
  assert pg_temp.lock('4PG-AGPBBB', v_pro) is null;
  assert pg_temp.offer('4PG-AGPBBC', v_pro) = 'SITTER_UNAVAILABLE_DATES', 'one day after a stay: inside the pause';
  assert pg_temp.offer('4PG-AGPBBD', v_pro) is null, 'two days after: allowed';

  -- Weekly day off and minimum notice (new requests only).
  update public.sitter_profiles set weekly_off_days = array[extract(isodow from d + 30)::smallint], min_notice_days = 3 where id = v_pro;
  perform pg_temp.req('4PG-AGPDAB', v_owner, 'homeVisits', d + 30, 1);
  perform pg_temp.req('4PG-AGPNAB', v_owner, 'homeVisits', current_date + 1, 1);
  assert pg_temp.offer('4PG-AGPDAB', v_pro) = 'SITTER_DAY_OFF', 'weekly day off';
  assert pg_temp.offer('4PG-AGPNAB', v_pro) = 'SITTER_MIN_NOTICE', 'minimum notice';
  -- Rules only while Pro.
  perform public.pro_sync_subscription(v_pro, 'stripe', 'monthly', 'EUR', 'canceled', now() - interval '1 day', false, 'sub_agenda');
  assert pg_temp.offer('4PG-AGPNAB', v_pro) is null, 'no Pro: no notice rule';

  -- Loads seen by the app: per day, no request.
  perform pg_temp.act(v_owner::text); set local role authenticated;
  select visits into v_n from public.sitter_day_loads(array[v_pro]) where day = d;
  assert v_n = 2, 'two visits on the day: ' || v_n;
  assert (select walks from public.sitter_day_loads(array[v_pro]) where day = d) = 2;
  reset role;

  -- Demand map: Pro only, counts of requests sent to other sitters nearby (other tests add their own requests:
  -- compare with the counts before).
  perform pg_temp.act(v_pro::text); set local role authenticated;
  begin perform * from public.my_area_demand(90); assert false, 'demand map is Pro';
  exception when raise_exception then assert sqlerrm = 'PRO_REQUIRED', sqlerrm; end;
  reset role;
  perform public.pro_sync_subscription(v_pro, 'stripe', 'monthly', 'EUR', 'active', now() + interval '30 days', false, 'sub_agenda');
  perform pg_temp.act(v_pro::text); set local role authenticated;
  create temp table before_demand as select * from public.my_area_demand(90);
  reset role;
  perform pg_temp.req('4PG-AGDMAB', v_owner, 'boarding', d + 40, 3);
  insert into public.negotiation_threads (request_id, sitter_id) values ('4PG-AGDMAB', v_near);
  perform pg_temp.act(v_pro::text); set local role authenticated;
  assert coalesce((select requests from public.my_area_demand(90) where day = d + 41), 0)
       = coalesce((select requests from before_demand where day = d + 41), 0) + 1, 'one more request on that day nearby';
  assert coalesce((select requests from public.my_area_demand(90) where day = d + 43), 0)
       = coalesce((select requests from before_demand where day = d + 43), 0), 'after the stay: unchanged';
  reset role;
  raise notice 'agenda Pro: visit and walk capacity, stays alone, pause, days off, notice, lock re-check, demand map';
end $$;
