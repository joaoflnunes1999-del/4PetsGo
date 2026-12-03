-- « Ma vitrine » (Pro): gallery on the public profile and paid extras in requests (price of the stay + each extra).
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare
  v_alice uuid := '00000000-0000-0000-0000-0000000000a1';
  v_cam uuid := '00000000-0000-0000-0000-0000000000c1';
  v_marc uuid := '00000000-0000-0000-0000-0000000000c2';
  v_pet uuid := '00000000-0000-0000-0000-00000000f001';
  v_id text;
  v_price int;
  v_floor int;
  i int;
begin
  perform public.pro_sync_subscription(v_cam, 'stripe', 'monthly', 'EUR', 'active', now() + interval '30 days', false, 'sub_showcase');
  update public.sitter_profiles set extras = '{bath,medication}' where id = v_cam;
  update public.sitter_profiles set extras = '{bath}' where id = v_marc; -- not Pro: no extras for them

  perform pg_temp.act(v_alice::text); set local role authenticated;
  -- Every requested extra needs a price of at least 1 € per unit; unknown extras are refused.
  begin perform public.create_booking_request(array[v_pet], 'boarding', current_date + 120, 2, array[v_cam, v_marc], null, null,
      '[{"key":"bath","qty":2}]', '{}'); assert false, 'price needed';
  exception when raise_exception then assert sqlerrm = 'EXTRA_BELOW_MINIMUM', sqlerrm; end;
  begin perform public.create_booking_request(array[v_pet], 'boarding', current_date + 120, 2, array[v_cam, v_marc], null, null,
      '[{"key":"bath","qty":2}]', '{"bath":99}'); assert false, 'at least 1 €';
  exception when raise_exception then assert sqlerrm = 'EXTRA_BELOW_MINIMUM', sqlerrm; end;
  begin perform public.create_booking_request(array[v_pet], 'boarding', current_date + 120, 2, array[v_cam, v_marc], null, null,
      '[{"key":"massage","qty":1}]', '{"massage":500}'); assert false, 'unknown extra';
  exception when raise_exception then assert sqlerrm = 'INVALID_EXTRAS', sqlerrm; end;

  -- Bath × 2 at 3 €, medication for the stay at 5 €, vet transport at 10 € (Camille does not offer it).
  v_id := public.create_booking_request(array[v_pet], 'boarding', current_date + 120, 2, array[v_cam, v_marc], 5000, null,
    '[{"key":"bath","qty":2},{"key":"medication","qty":9},{"key":"vetTransport","qty":1}]', '{"bath":300,"medication":500,"vetTransport":1000}');
  select floor_cents into v_floor from public.booking_requests where id = v_id;
  assert (select extras from public.negotiation_threads where request_id = v_id and sitter_id = v_cam)
    = '[{"key":"bath","qty":2},{"key":"medication","qty":1}]'::jsonb, 'Camille gets the extras she offers (a stay price is one unit)';
  assert (select extras from public.negotiation_threads where request_id = v_id and sitter_id = v_marc) = '[]'::jsonb, 'no extras without Pro';
  select price_cents into v_price from public.offers where request_id = v_id and sitter_id = v_cam;
  assert v_price = 5000 + 2 * 300 + 500, 'offer = stay + extras: ' || v_price;
  assert (select extra_prices from public.offers where request_id = v_id and sitter_id = v_cam) = '{"bath":300,"medication":500}'::jsonb;
  assert (select price_cents from public.offers where request_id = v_id and sitter_id = v_marc) = 5000, 'Marc: the stay only';
  reset role;

  -- Camille answers with two prices: 154 € for the stay, 3,50 € per bath, 6 € for the medication.
  perform pg_temp.act(v_cam::text); set local role authenticated;
  begin perform public.respond_to_offer(v_id, v_cam, 'counter', 15400, null, '{"bath":350}'); assert false, 'each extra needs a price';
  exception when raise_exception then assert sqlerrm = 'EXTRA_BELOW_MINIMUM', sqlerrm; end;
  begin perform public.respond_to_offer(v_id, v_cam, 'counter', v_floor - 1, null, '{"bath":350,"medication":600}'); assert false, 'stay ≥ minimum';
  exception when raise_exception then assert sqlerrm = 'BELOW_MINIMUM', sqlerrm; end;
  assert public.respond_to_offer(v_id, v_cam, 'counter', 15400, null, '{"bath":350,"medication":600,"vetTransport":900}') = 'countered';
  assert (select extra_prices from public.offers where request_id = v_id and sitter_id = v_cam order by seq desc limit 1)
    = '{"bath":350,"medication":600}'::jsonb, 'only the thread''s extras are kept';
  reset role;

  -- Alice accepts: the mission price is the total (fees, commission and payment unchanged).
  perform pg_temp.act(v_alice::text); set local role authenticated;
  assert public.respond_to_offer(v_id, v_cam, 'accept') = 'locked';
  assert (select price_cents from public.missions where request_id = v_id) = 15400 + 700 + 600, 'mission = total';
  reset role;

  -- Gallery: Pro only, own folder, 12 photos at most; seen by members while the Pet Sitter is Pro.
  perform pg_temp.act(v_marc::text); set local role authenticated;
  begin insert into public.sitter_showcase_photos (sitter_id, storage_path) values (v_marc, v_marc || '/a.jpg'); assert false, 'gallery is Pro';
  exception when insufficient_privilege then null; end;
  reset role;
  perform pg_temp.act(v_cam::text); set local role authenticated;
  begin insert into public.sitter_showcase_photos (sitter_id, storage_path) values (v_cam, v_marc || '/a.jpg'); assert false, 'own folder';
  exception when raise_exception then assert sqlerrm = 'INVALID_PHOTO', sqlerrm; end;
  for i in 1..12 loop
    insert into public.sitter_showcase_photos (sitter_id, storage_path, caption) values (v_cam, v_cam || '/p' || i || '.jpg', E'Promenade au parc <i>ensoleillé</i>');
  end loop;
  begin insert into public.sitter_showcase_photos (sitter_id, storage_path) values (v_cam, v_cam || '/p13.jpg'); assert false, '12 at most';
  exception when raise_exception then assert sqlerrm = 'SHOWCASE_FULL', sqlerrm; end;
  update public.sitter_profiles set extras = '{bath,vetTransport,injections}' where id = v_cam;
  begin update public.sitter_profiles set extras = '{massage}' where id = v_cam; assert false, 'known extras only';
  exception when check_violation then null; end;
  reset role;
  insert into public.sitter_showcase_photos (sitter_id, storage_path) values (v_marc, v_marc || '/old.jpg'); -- from an earlier Pro period
  perform pg_temp.act(v_alice::text); set local role authenticated;
  assert (select count(*) from public.sitter_showcase_photos where sitter_id = v_cam) = 12, 'members see a Pro showcase';
  assert (select caption from public.sitter_showcase_photos where sitter_id = v_cam limit 1) = 'Promenade au parc ensoleillé', 'caption cleaned';
  assert (select count(*) from public.sitter_showcase_photos where sitter_id = v_marc) = 0, 'not while the sitter is not Pro';
  reset role;
  raise notice 'sitter showcase: extras priced apart (≥ 1 per unit, Pro sitters who offer them), offer = stay + extras, Pro gallery of 12';
end $$;
