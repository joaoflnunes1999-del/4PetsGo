-- Travel fee for home visits and dog walks (10/12/2026): round trip between the Owner's zone and the Pet Sitter,
-- × km rate × days, fixed per thread, added to the mission price (fees and commission apply to it); none for
-- boarding, none without an Owner zone; a member cannot rewrite it.
begin;
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000ee01'), -- owner Ana (zone in Paris)
  ('00000000-0000-0000-0000-00000000ee02'), -- sitter Paul
  ('00000000-0000-0000-0000-00000000ee03'); -- owner Léa (no zone)
insert into public.profiles (id, role, first_name, city_id, country) values
  ('00000000-0000-0000-0000-00000000ee01', 'owner', 'Ana', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000ee02', 'sitter', 'Paul', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000ee03', 'owner', 'Léa', 'paris', 'FR');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000ee02', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}');
insert into public.sitter_services (sitter_id, type, daily_rates) values
  ('00000000-0000-0000-0000-00000000ee02', 'boarding', '{"dogLarge":2340}'),
  ('00000000-0000-0000-0000-00000000ee02', 'homeVisits', '{"dogLarge":1500}');
insert into public.sitter_services (sitter_id, type, walk_price_cents) values
  ('00000000-0000-0000-0000-00000000ee02', 'dogWalking', 1500);
insert into public.pets (id, owner_id, name, species, breed_id, weight_kg) values
  ('00000000-0000-0000-0000-00000000ee0a', '00000000-0000-0000-0000-00000000ee01', 'Moka', 'dog', 'dog-golden-retriever', 28),
  ('00000000-0000-0000-0000-00000000ee0b', '00000000-0000-0000-0000-00000000ee03', 'Rex', 'dog', 'dog-golden-retriever', 28);
insert into public.member_areas (member_id, lat, lng) values ('00000000-0000-0000-0000-00000000ee01', 48.85, 2.33);

do $$
declare
  v_trip integer := round(private.distance_km(48.85, 2.33, 48.87, 2.36) * 2 * 37)::integer;
  v_walk text; v_visit text; v_board text; v_lea text; v_km integer; v_m public.missions;
begin
  assert v_trip > 0, 'some distance';
  perform pg_temp.act('00000000-0000-0000-0000-00000000ee01'); set local role authenticated;
  v_walk := public.create_booking_request(array['00000000-0000-0000-0000-00000000ee0a']::uuid[], 'dogWalking', current_date + 30, 3,
    array['00000000-0000-0000-0000-00000000ee02']::uuid[], 6000);
  v_visit := public.create_booking_request(array['00000000-0000-0000-0000-00000000ee0a']::uuid[], 'homeVisits', current_date + 40, 2,
    array['00000000-0000-0000-0000-00000000ee02']::uuid[], 6000);
  v_board := public.create_booking_request(array['00000000-0000-0000-0000-00000000ee0a']::uuid[], 'boarding', current_date + 50, 2,
    array['00000000-0000-0000-0000-00000000ee02']::uuid[], 6000);

  -- Fixed per thread, readable by both parties: 3 walks, 2 visit days, nothing for boarding.
  select km_fee_cents into v_km from public.negotiation_threads where request_id = v_walk;
  assert v_km = v_trip * 3, format('walks: %s, expected %s', v_km, v_trip * 3);
  select km_fee_cents into v_km from public.negotiation_threads where request_id = v_visit;
  assert v_km = v_trip * 2, format('visits: %s', v_km);
  select km_fee_cents into v_km from public.negotiation_threads where request_id = v_board;
  assert v_km = 0, 'no km fee for boarding';
  reset role;

  -- Nobody rewrites it (even an update that reaches the table keeps the server's value).
  update public.negotiation_threads set km_fee_cents = 1 where request_id = v_walk;
  assert (select km_fee_cents from public.negotiation_threads where request_id = v_walk) = v_trip * 3, 'km fee fixed';

  -- Paul accepts the walks: the mission price includes the fee; the Owner's fee is computed on it.
  perform pg_temp.act('00000000-0000-0000-0000-00000000ee02'); set local role authenticated;
  perform public.respond_to_offer(v_walk, '00000000-0000-0000-0000-00000000ee02', 'accept');
  reset role;
  select * into v_m from public.missions where request_id = v_walk;
  assert v_m.km_fee_cents = v_trip * 3, 'mission keeps the fee';
  assert v_m.price_cents = 6000 + v_trip * 3, format('mission price %s', v_m.price_cents);
  assert (select q.price_cents from public.stripe_checkout_quote(v_m.id, '00000000-0000-0000-0000-00000000ee01') q) = 6000 + v_trip * 3,
    'checkout charges the fee';
  assert (select q.owner_fee_cents from public.stripe_checkout_quote(v_m.id, '00000000-0000-0000-0000-00000000ee01') q)
    = round((6000 + v_trip * 3) * 0.05), 'owner fee on the fee too';

  -- An Owner without a zone: no fee.
  perform pg_temp.act('00000000-0000-0000-0000-00000000ee03'); set local role authenticated;
  v_lea := public.create_booking_request(array['00000000-0000-0000-0000-00000000ee0b']::uuid[], 'dogWalking', current_date + 60, 1,
    array['00000000-0000-0000-0000-00000000ee02']::uuid[], 2000);
  reset role;
  assert (select km_fee_cents from public.negotiation_threads where request_id = v_lea) = 0, 'no zone, no fee';

  raise notice 'km fee: visits and walks, round trip × days, fixed per thread, in the mission price and the fees';
end $$;

rollback;
