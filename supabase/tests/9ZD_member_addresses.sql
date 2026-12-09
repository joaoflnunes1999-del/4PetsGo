-- Private addresses (09/12/2026): read and written by the member only, cleaned; required (when the project says so)
-- for a Pet Sitter to make or accept an offer and for the Owner to pay; once the mission is confirmed, each party
-- reads the other's address, never before; gone with a closed account.
begin;
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000dd01'), -- owner Ana
  ('00000000-0000-0000-0000-00000000dd02'), -- sitter Paul
  ('00000000-0000-0000-0000-00000000dd03'); -- owner Léa (stranger)
insert into public.profiles (id, role, first_name, city_id, country) values
  ('00000000-0000-0000-0000-00000000dd01', 'owner', 'Ana', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000dd02', 'sitter', 'Paul', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000dd03', 'owner', 'Léa', 'paris', 'FR');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000dd02', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}');
insert into public.sitter_services (sitter_id, type, daily_rates) values
  ('00000000-0000-0000-0000-00000000dd02', 'boarding', '{"dogLarge":2340}');
insert into public.pets (id, owner_id, name, species, breed_id, weight_kg) values
  ('00000000-0000-0000-0000-00000000dd0f', '00000000-0000-0000-0000-00000000dd01', 'Moka', 'dog', 'dog-golden-retriever', 28);
update private.app_settings set value = 'true' where key = 'address_required';

create table public._s (k text primary key, v text);

do $$
declare v_req text; v_m uuid; n integer;
begin
  -- Ana asks Paul; Paul has no address: he can neither counter nor accept.
  perform pg_temp.act('00000000-0000-0000-0000-00000000dd01'); set local role authenticated;
  v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000dd0f']::uuid[], 'boarding', current_date + 20, 3,
    array['00000000-0000-0000-0000-00000000dd02']::uuid[], 7000);
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000dd02'); set local role authenticated;
  begin
    perform public.respond_to_offer(v_req, '00000000-0000-0000-0000-00000000dd02', 'counter', 8000);
    raise exception 'a Pet Sitter without address must not counter';
  exception when raise_exception then assert sqlerrm = 'ADDRESS_REQUIRED', sqlerrm; end;
  begin
    perform public.respond_to_offer(v_req, '00000000-0000-0000-0000-00000000dd02', 'accept');
    raise exception 'a Pet Sitter without address must not accept';
  exception when raise_exception then assert sqlerrm = 'ADDRESS_REQUIRED', sqlerrm; end;

  -- Paul adds his address (cleaned); nobody writes or reads someone else's.
  insert into public.member_addresses (member_id, street, postal_code, town, country)
    values (auth.uid(), '  12 rue <b>des Lilas</b> ', '75011', 'Paris', 'FR');
  assert (select street from public.member_addresses where member_id = auth.uid()) = '12 rue des Lilas', 'address cleaned';
  begin
    insert into public.member_addresses (member_id, street, postal_code, town, country)
      values ('00000000-0000-0000-0000-00000000dd03', '1 rue X', '75001', 'Paris', 'FR');
    raise exception 'no address in someone else''s name';
  exception when insufficient_privilege then null; end;
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000dd03'); set local role authenticated;
  assert (select count(*) from public.member_addresses) = 0, 'a stranger reads no address';

  -- Paul accepts; the mission waits for payment: nobody reads the other's address yet.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000dd02'); set local role authenticated;
  perform public.respond_to_offer(v_req, '00000000-0000-0000-0000-00000000dd02', 'accept');
  reset role;
  select id into v_m from public.missions where request_id = v_req;
  insert into public._s values ('m', v_m::text);
  perform pg_temp.act('00000000-0000-0000-0000-00000000dd02'); set local role authenticated;
  begin
    perform * from public.mission_address(v_m);
    raise exception 'no address before confirmation';
  exception when raise_exception then assert sqlerrm = 'MISSION_NOT_CONFIRMED', sqlerrm; end;
  reset role;

  -- Ana has no address: she cannot pay.
  begin
    perform * from public.stripe_checkout_quote(v_m, '00000000-0000-0000-0000-00000000dd01');
    raise exception 'an Owner without address must not pay';
  exception when raise_exception then assert sqlerrm = 'ADDRESS_REQUIRED', sqlerrm; end;
  perform pg_temp.act('00000000-0000-0000-0000-00000000dd01'); set local role authenticated;
  insert into public.member_addresses (member_id, street, postal_code, town, country)
    values (auth.uid(), '5 avenue Anatole France', '75007', 'Paris', 'FR');
  reset role;
  select count(*) into n from public.stripe_checkout_quote(v_m, '00000000-0000-0000-0000-00000000dd01');
  assert n = 1, 'quote once both have an address';

  -- Confirmed: each reads the other's address; a stranger reads nothing.
  update public.missions set status = 'confirmed' where id = v_m;
  perform pg_temp.act('00000000-0000-0000-0000-00000000dd02'); set local role authenticated;
  assert (select street from public.mission_address(v_m)) = '5 avenue Anatole France', 'the Pet Sitter reads the Owner''s address';
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000dd01'); set local role authenticated;
  assert (select street || ', ' || postal_code || ' ' || town from public.mission_address(v_m)) = '12 rue des Lilas, 75011 Paris', 'the Owner reads the Pet Sitter''s';
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000dd03'); set local role authenticated;
  begin
    perform * from public.mission_address(v_m);
    raise exception 'a stranger must not read it';
  exception when raise_exception then assert sqlerrm = 'FORBIDDEN', sqlerrm; end;
  reset role;

  -- A closed account keeps no address.
  update public.profiles set deleted_at = now() where id = '00000000-0000-0000-0000-00000000dd02';
  assert not exists (select 1 from public.member_addresses where member_id = '00000000-0000-0000-0000-00000000dd02'), 'address gone with the account';
  raise notice 'member addresses: private, cleaned, required to offer, accept and pay, revealed to the other party once confirmed, gone with a closed account';
end $$;
rollback;
