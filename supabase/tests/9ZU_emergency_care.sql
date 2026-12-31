-- Emergencies (block B7, 31/12/2026): the emergency contact, the vet and the urgent-care limit are part of the signed
-- sheet (any change asks for a new signature); during a confirmed or running mission each party gets the other's
-- phone and every emergency action is written in the chat; never for strangers, never before or after the mission.
begin;
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000ef01'), ('00000000-0000-0000-0000-00000000ef02'), ('00000000-0000-0000-0000-00000000ef03');
insert into public.profiles (id, role, first_name, city_id, country) values
  ('00000000-0000-0000-0000-00000000ef01', 'owner', 'Ana', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000ef02', 'sitter', 'Paul', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000ef03', 'owner', 'Léa', 'paris', 'FR');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000ef02', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}');
insert into public.sitter_services (sitter_id, type, daily_rates) values
  ('00000000-0000-0000-0000-00000000ef02', 'boarding', '{"dogLarge":2340}');
insert into public.personal_details (id, last_name, birth_date, phone) values
  ('00000000-0000-0000-0000-00000000ef02', 'Martin', '1990-01-01', '+33612345678');
insert into public.pets (id, owner_id, name, species, breed_id, weight_kg) values
  ('00000000-0000-0000-0000-00000000ef0f', '00000000-0000-0000-0000-00000000ef01', 'Moka', 'dog', 'dog-golden-retriever', 28);

do $$
declare v_req text; v_m uuid; v_sig public.pet_care_signatures; v_info jsonb; v_sheet jsonb;
  v_moka constant uuid := '00000000-0000-0000-0000-00000000ef0f';
begin
  perform pg_temp.act('00000000-0000-0000-0000-00000000ef01'); set local role authenticated;
  insert into public.pet_care (pet_id, medications, vet_name, vet_phone, vet_address, emergency_name, emergency_phone, emergency_care_limit_cents)
    values (v_moka, '[]', 'Clinique des Brotteaux', '0478000000', '1 rue X, Lyon', 'Marie Dupont', '0611223344', 30000);
  begin
    update public.pet_care set emergency_care_limit_cents = -1 where pet_id = v_moka;
    assert false, 'negative limit refused';
  exception when check_violation then null; end;
  perform public.sign_pet_care(v_moka, 'care-2026-12-09');
  select * into v_sig from public.pet_care_signatures where pet_id = v_moka order by signed_at desc limit 1;
  assert v_sig.snapshot ->> 'emergency_name' = 'Marie Dupont' and v_sig.snapshot ->> 'emergency_phone' = '0611223344'
     and (v_sig.snapshot ->> 'emergency_care_limit_cents')::int = 30000 and v_sig.snapshot ->> 'vet_address' = '1 rue X, Lyon',
     'emergency part in the signed copy';
  -- Changing the contact or the limit undoes the signature.
  update public.pet_care set emergency_care_limit_cents = 0 where pet_id = v_moka;
  assert (select signed_at from public.pet_care where pet_id = v_moka) is null, 'limit changed: new signature needed';
  perform public.sign_pet_care(v_moka, 'care-2026-12-09');
  update public.pet_care set vet_phone = '0478999999' where pet_id = v_moka;
  assert (select signed_at from public.pet_care where pet_id = v_moka) is null, 'vet changed: new signature needed';
  perform public.sign_pet_care(v_moka, 'care-2026-12-09');

  v_req := public.create_booking_request(array[v_moka]::uuid[], 'boarding', current_date + 40, 3,
    array['00000000-0000-0000-0000-00000000ef02']::uuid[], 7000);
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000ef02'); set local role authenticated;
  perform public.respond_to_offer(v_req, '00000000-0000-0000-0000-00000000ef02', 'accept');
  reset role;
  select id into v_m from public.missions where request_id = v_req;

  -- Before the confirmation: nothing.
  perform pg_temp.act('00000000-0000-0000-0000-00000000ef01'); set local role authenticated;
  begin perform public.mission_emergency_info(v_m); assert false, 'not confirmed';
  exception when raise_exception then assert sqlerrm = 'MISSION_NOT_CONFIRMED', sqlerrm; end;
  perform public.confirm_mission(v_m);
  v_info := public.mission_emergency_info(v_m);
  assert v_info ->> 'other_phone' = '+33612345678' and v_info ->> 'currency' = 'EUR', 'owner gets the sitter''s phone';
  perform public.log_emergency(v_m, 'call_sitter');
  begin perform public.log_emergency(v_m, 'dance'); assert false, 'unknown action';
  exception when raise_exception then assert sqlerrm = 'INVALID_ACTION', sqlerrm; end;
  reset role;

  perform pg_temp.act('00000000-0000-0000-0000-00000000ef02'); set local role authenticated;
  v_info := public.mission_emergency_info(v_m);
  assert v_info ->> 'other_phone' is null, 'an Owner without a phone: none';
  v_sheet := public.mission_care_sheets(v_m) -> 0;
  assert v_sheet ->> 'emergency_name' = 'Marie Dupont' and (v_sheet ->> 'emergency_care_limit_cents')::int = 0,
    'the sitter reads the emergency part of the signed sheet';
  perform public.log_emergency(v_m, 'call_contact');
  reset role;

  perform pg_temp.act('00000000-0000-0000-0000-00000000ef03'); set local role authenticated;
  begin perform public.mission_emergency_info(v_m); assert false, 'stranger';
  exception when raise_exception then assert sqlerrm = 'FORBIDDEN', sqlerrm; end;
  begin perform public.log_emergency(v_m, 'call_vet'); assert false, 'stranger';
  exception when raise_exception then assert sqlerrm = 'FORBIDDEN', sqlerrm; end;
  reset role;

  assert (select count(*) from public.mission_events where mission_id = v_m and kind = 'emergency') = 2, 'two emergency events';
  assert (select payload ->> 'by' from public.mission_events where mission_id = v_m and kind = 'emergency' order by id limit 1) = 'owner', 'who';
  raise notice 'emergency: contact, vet and limit signed; phones and chat trace during the mission only, parties only';
end $$;
rollback;
