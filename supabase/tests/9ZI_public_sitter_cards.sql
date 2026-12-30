-- Visitors' search (10/12/2026): without an account, the cards near a place, never levels or exact positions.
do $$
declare r record; n int;
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  -- Camille (fixture) lives in Paris (48.86, 2.35) and offers boarding.
  select * into r from public.public_sitter_cards(48.85, 2.34, 'boarding')
    where id = '00000000-0000-0000-0000-0000000000c1';
  assert r.id is not null, 'a visitor sees the Pet Sitter near Paris';
  assert r.first_name = 'Camille', 'first name shown';
  assert r.distance_km between 1 and 3, 'distance rounded to whole km';
  assert r.pro is not null, 'Pro flag present';
  select count(*) into n from unnest(array['boarding','homeVisits','dogWalking']) x(t), lateral public.public_sitter_cards(48.85, 2.34, x.t) c
    where c.id = '00000000-0000-0000-0000-0000000000c1' and not (x.t = any(r.services));
  assert n = 0, 'a service she does not offer hides her';
  select count(*) into n from public.public_sitter_cards(45.76, 4.83, null)
    where id = '00000000-0000-0000-0000-0000000000c1';
  assert n = 0, 'Lyon is too far';
  begin
    perform public.public_sitter_cards(48.85, 2.34, 'grooming');
    assert false, 'unknown service refused';
  exception when others then assert sqlerrm = 'INVALID_SERVICE', sqlerrm;
  end;
  -- Dates (30/12/2026): only the Pet Sitters free on the chosen days.
  reset role;
  update public.sitter_profiles set unavailable_dates = array[current_date + 10] where id = '00000000-0000-0000-0000-0000000000c1';
  set local role anon;
  select count(*) into n from public.public_sitter_cards(48.85, 2.34, 'boarding', current_date + 8, 5)
    where id = '00000000-0000-0000-0000-0000000000c1';
  assert n = 0, 'a Pet Sitter on holiday one of the days is hidden';
  select count(*) into n from public.public_sitter_cards(48.85, 2.34, 'boarding', current_date + 11, 3)
    where id = '00000000-0000-0000-0000-0000000000c1';
  assert n = 1, 'free on the other days: shown';
  select count(*) into n from public.public_sitter_cards(48.85, 2.34, 'boarding')
    where id = '00000000-0000-0000-0000-0000000000c1';
  assert n = 1, 'without dates: shown';
  begin
    perform public.public_sitter_cards(48.85, 2.34, 'boarding', current_date - 1, 3);
    assert false, 'a day in the past refused';
  exception when others then assert sqlerrm = 'INVALID_DATES', sqlerrm;
  end;
  begin
    perform public.public_sitter_cards(48.85, 2.34, 'boarding', current_date + 2, 31);
    assert false, 'more than 30 days refused';
  exception when others then assert sqlerrm = 'INVALID_DATES', sqlerrm;
  end;
  reset role;
  update public.sitter_profiles set unavailable_dates = '{}' where id = '00000000-0000-0000-0000-0000000000c1';
  set local role anon;
  -- The visitor still cannot read the tables themselves.
  begin
    perform 1 from public.sitter_profiles limit 1;
    assert false, 'anon cannot read sitter_profiles';
  exception when insufficient_privilege then null;
  end;
  assert public.is_listed_sitter('00000000-0000-0000-0000-0000000000c1'), 'sitter avatar readable';
  assert not public.is_listed_sitter('00000000-0000-0000-0000-0000000000a1'), 'owner avatar not readable';
  reset role;
end $$;
-- No level, Paw Points, exact position or handle in what the function returns.
do $$
begin
  assert not exists (
    select 1 from pg_proc p, unnest(p.proargnames) a
    where p.proname = 'public_sitter_cards' and a in ('paw_points', 'level', 'lat', 'lng', 'handle', 'from_cents', 'daily_rates')
  ), 'no private columns returned';
end $$;
do $$ begin raise notice 'public sitter cards: visitors see name, photo, rating, reviews and Pro near a place, free on the chosen dates; no level, Paw Points or exact position'; end $$;
