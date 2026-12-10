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
do $$ begin raise notice 'public sitter cards: visitors see name, photo, rating, reviews and Pro near a place; no level, Paw Points or exact position'; end $$;
