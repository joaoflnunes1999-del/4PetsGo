-- No request to a Pet Sitter on holiday or already taken on its dates.
do $$
declare
  v_owner uuid := '00000000-0000-0000-0000-00000000f301';
  v_sitter uuid := '00000000-0000-0000-0000-00000000f302';
begin
  insert into auth.users (id) values (v_owner), (v_sitter);
  insert into public.profiles (id, role, first_name, city_id, country) values (v_owner, 'owner', 'Anne', 'paris', 'FR'), (v_sitter, 'sitter', 'Paul', 'paris', 'FR');
  insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes, unavailable_dates)
    values (v_sitter, 30, 48.86, 2.35, '{dog}', '{dogMedium}', array[current_date + 7]);

  -- Holiday inside the stay: refused.
  insert into public.booking_requests (id, owner_id, service, start_date, days, country, currency, floor_cents)
    values ('4PG-HOLAAA', v_owner, 'boarding', current_date + 5, 4, 'FR', 'EUR', 6000);
  begin
    insert into public.negotiation_threads (request_id, sitter_id) values ('4PG-HOLAAA', v_sitter);
    assert false, 'a sitter on holiday must not receive the request';
  exception when raise_exception then
    assert sqlerrm = 'SITTER_UNAVAILABLE_DATES', sqlerrm;
  end;

  -- Free days: accepted.
  insert into public.booking_requests (id, owner_id, service, start_date, days, country, currency, floor_cents)
    values ('4PG-HOLBBB', v_owner, 'boarding', current_date + 8, 2, 'FR', 'EUR', 6000);
  insert into public.negotiation_threads (request_id, sitter_id) values ('4PG-HOLBBB', v_sitter);

  -- Already locked on those days by another request: refused.
  update public.booking_requests set status = 'locked', locked_sitter_id = v_sitter, locked_at = now() where id = '4PG-HOLBBB';
  insert into public.booking_requests (id, owner_id, service, start_date, days, country, currency, floor_cents)
    values ('4PG-HOLCCC', v_owner, 'boarding', current_date + 9, 3, 'FR', 'EUR', 6000);
  begin
    insert into public.negotiation_threads (request_id, sitter_id) values ('4PG-HOLCCC', v_sitter);
    assert false, 'a sitter already booked must not receive the request';
  exception when raise_exception then
    assert sqlerrm = 'SITTER_UNAVAILABLE_DATES', sqlerrm;
  end;
  raise notice 'sitter holidays guard: holidays and locked days refused, free days accepted';
end $$;
