-- Mission confirmation e-mail (09/12/2026): the webhook (service role) reads the mission, both parties' e-mail and
-- language and each one's address, only once the mission is confirmed; members cannot call it.
begin;
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000de01', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000de02', 'paul@example.com');
insert into public.profiles (id, role, first_name, city_id, country, language) values
  ('00000000-0000-0000-0000-00000000de01', 'owner', 'Ana', 'paris', 'FR', 'pt'),
  ('00000000-0000-0000-0000-00000000de02', 'sitter', 'Paul', 'paris', 'FR', null);
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000de02', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}');
insert into public.sitter_services (sitter_id, type, daily_rates) values
  ('00000000-0000-0000-0000-00000000de02', 'boarding', '{"dogLarge":2340}');
insert into public.pets (id, owner_id, name, species, breed_id, weight_kg) values
  ('00000000-0000-0000-0000-00000000de0f', '00000000-0000-0000-0000-00000000de01', 'Moka', 'dog', 'dog-golden-retriever', 28);
insert into public.member_addresses (member_id, street, postal_code, town, country) values
  ('00000000-0000-0000-0000-00000000de01', '5 avenue Anatole France', '75007', 'Paris', 'FR'),
  ('00000000-0000-0000-0000-00000000de02', '12 rue des Lilas', '75011', 'Paris', 'FR');

do $$
declare v_req text; v_m uuid; d jsonb;
begin
  perform pg_temp.act('00000000-0000-0000-0000-00000000de01'); set local role authenticated;
  v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000de0f']::uuid[], 'boarding', current_date + 20, 3,
    array['00000000-0000-0000-0000-00000000de02']::uuid[], 7000);
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000de02'); set local role authenticated;
  perform public.respond_to_offer(v_req, '00000000-0000-0000-0000-00000000de02', 'accept');
  reset role;
  select id into v_m from public.missions where request_id = v_req;

  -- Not confirmed yet: nothing to send.
  begin
    perform public.mission_confirmation_details(v_m);
    raise exception 'no details before confirmation';
  exception when raise_exception then assert sqlerrm = 'MISSION_NOT_CONFIRMED', sqlerrm; end;

  update public.missions set status = 'confirmed' where id = v_m;
  d := public.mission_confirmation_details(v_m);
  assert d->>'request_id' = v_req and d->>'service' = 'boarding' and (d->>'days')::int = 3, d::text;
  assert d->'pets' = '["Moka"]'::jsonb, 'pet names';
  assert d#>>'{owner,email}' = 'ana@example.com' and d#>>'{owner,language}' = 'pt', 'owner contact';
  assert d#>>'{sitter,email}' = 'paul@example.com' and d#>'{sitter,language}' = 'null'::jsonb, 'sitter contact';
  assert d#>>'{owner,address,street}' = '5 avenue Anatole France', 'owner address';
  assert d#>>'{sitter,address,postal_code}' = '75011', 'sitter address';
  assert d#>>'{sitter,handle}' is not null, 'handle';

  -- Members cannot read it (e-mails and addresses of both parties).
  perform pg_temp.act('00000000-0000-0000-0000-00000000de01'); set local role authenticated;
  begin
    perform public.mission_confirmation_details(v_m);
    raise exception 'a member must not call it';
  exception when insufficient_privilege then null; end;
  reset role;
  raise notice 'mission confirmation e-mail: details for the webhook only, once confirmed, with both addresses';
end $$;
rollback;
