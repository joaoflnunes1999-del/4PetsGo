-- More animals (11/12/2026): rabbits and rodents, birds, fish, reptiles priced like a cat; a request reaches only
-- Pet Sitters who accept every one of its animals.
begin;
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000ef01'), -- owner Ana
  ('00000000-0000-0000-0000-00000000ef02'), -- sitter Paul: dogs and rabbits
  ('00000000-0000-0000-0000-00000000ef03'); -- sitter Zoé: dogs only
insert into public.profiles (id, role, first_name, city_id, country) values
  ('00000000-0000-0000-0000-00000000ef01', 'owner', 'Ana', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000ef02', 'sitter', 'Paul', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000ef03', 'sitter', 'Zoé', 'paris', 'FR');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000ef02', 30, 48.87, 2.36, '{dog,rodent}', '{cat,dogMedium}'),
  ('00000000-0000-0000-0000-00000000ef03', 30, 48.87, 2.36, '{dog}', '{dogMedium}');
insert into public.sitter_services (sitter_id, type, daily_rates) values
  ('00000000-0000-0000-0000-00000000ef02', 'boarding', '{"cat":1200}'),
  ('00000000-0000-0000-0000-00000000ef03', 'boarding', '{"dogMedium":2000}');
insert into public.pets (id, owner_id, name, species, breed_id) values
  ('00000000-0000-0000-0000-00000000ef0a', '00000000-0000-0000-0000-00000000ef01', 'Caramel', 'rodent', 'rodent-lapin-nain');

do $$
declare
  v_req text; v_floor integer; v_cat integer;
begin
  assert private.size_category('rodent', null, 'cat') = 'cat', 'a rabbit is priced like a cat';
  assert private.size_category('reptile', 3, null) = 'cat', 'weight ignored for a reptile';
  assert (select count(*) from public.breeds where species = 'bird') >= 2, 'bird kinds';
  begin
    insert into public.pets (owner_id, name, species, breed_id) values ('00000000-0000-0000-0000-00000000ef01', 'X', 'horse', 'dog-mixed');
    assert false, 'horse refused';
  exception when check_violation then null;
  end;

  perform pg_temp.act('00000000-0000-0000-0000-00000000ef01'); set local role authenticated;
  v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000ef0a']::uuid[], 'boarding', current_date + 30, 2,
    array['00000000-0000-0000-0000-00000000ef02']::uuid[], 6000);
  assert v_req is not null, 'Paul accepts rabbits';
  begin
    perform public.create_booking_request(array['00000000-0000-0000-0000-00000000ef0a']::uuid[], 'boarding', current_date + 40, 2,
      array['00000000-0000-0000-0000-00000000ef03']::uuid[], 6000);
    assert false, 'Zoé refused';
  exception when others then
    assert sqlerrm = 'SITTER_SPECIES_NOT_ACCEPTED', sqlerrm;
  end;
  reset role;
  select floor_cents into v_floor from public.booking_requests where id = v_req;
  select (min_daily_cents ->> 'cat')::integer * 2 into v_cat from public.pricing_config where country = 'FR';
  assert v_floor = v_cat, format('floor %s = cat price %s', v_floor, v_cat);
  raise notice 'more species: rodents priced like cats, a sitter who does not accept them is refused';
end $$;
rollback;
