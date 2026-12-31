-- The care sheet (09/12/2026): explicit medications, signed by the Owner with a proof kept on the server; any change
-- undoes the signature; a request needs signed sheets (when the project says so); the Pet Sitter of a confirmed
-- mission reads the signed copy and says so; alerts only when there is something to see.
begin;
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000ee01'), -- owner Ana
  ('00000000-0000-0000-0000-00000000ee02'), -- sitter Paul
  ('00000000-0000-0000-0000-00000000ee03'); -- owner Léa (stranger)
insert into public.profiles (id, role, first_name, city_id, country) values
  ('00000000-0000-0000-0000-00000000ee01', 'owner', 'Ana', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000ee02', 'sitter', 'Paul', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000ee03', 'owner', 'Léa', 'paris', 'FR');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000ee02', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}');
insert into public.sitter_services (sitter_id, type, daily_rates) values
  ('00000000-0000-0000-0000-00000000ee02', 'boarding', '{"dogLarge":2340}');
insert into public.pets (id, owner_id, name, species, breed_id, weight_kg) values
  ('00000000-0000-0000-0000-00000000ee0f', '00000000-0000-0000-0000-00000000ee01', 'Moka', 'dog', 'dog-golden-retriever', 28),
  ('00000000-0000-0000-0000-00000000ee0e', '00000000-0000-0000-0000-00000000ee01', 'Pistou', 'dog', 'dog-golden-retriever', 28);
update private.app_settings set value = 'true' where key = 'care_sheet_required';

do $$
declare v_req text; v_m uuid; v_at timestamptz; v_sig public.pet_care_signatures; v_sheets jsonb;
  v_moka constant uuid := '00000000-0000-0000-0000-00000000ee0f';
  v_pistou constant uuid := '00000000-0000-0000-0000-00000000ee0e';
begin
  perform pg_temp.act('00000000-0000-0000-0000-00000000ee01'); set local role authenticated;
  -- Medications must be explicit.
  begin
    insert into public.pet_care (pet_id, medications) values (v_moka, '[{"id":"m1","name":"Insuline","dosage":"8"}]');
    raise exception 'a vague medication must be refused';
  exception when check_violation then null; end;
  begin
    insert into public.pet_care (pet_id, medications)
      values (v_moka, '[{"id":"m1","name":"Insuline","quantity":0,"unit":"ui","route":"injection","schedule":"8 h"}]');
    raise exception 'a zero dose must be refused';
  exception when check_violation then null; end;
  -- Nobody signs by writing the columns.
  insert into public.pet_care (pet_id, medications, signed_at)
    values (v_moka, '[{"id":"m1","name":"Insuline","quantity":8,"unit":"ui","route":"injection","schedule":"8 h et 20 h"}]', now());
  assert (select signed_at from public.pet_care where pet_id = v_moka) is null, 'signed_at is the server''s';

  -- Unsigned: no request.
  begin
    perform public.create_booking_request(array[v_moka]::uuid[], 'boarding', current_date + 20, 3,
      array['00000000-0000-0000-0000-00000000ee02']::uuid[], 7000);
    raise exception 'an unsigned pet must not be requested';
  exception when raise_exception then assert sqlerrm = 'CARE_SHEET_UNSIGNED', sqlerrm; end;

  -- Signed: a proof with the exact sheet and its hash.
  v_at := public.sign_pet_care(v_moka, 'care-2026-12-09');
  assert (select signed_at from public.pet_care where pet_id = v_moka) = v_at, 'sheet signed';
  select * into v_sig from public.pet_care_signatures where pet_id = v_moka;
  assert v_sig.snapshot -> 'medications' -> 0 ->> 'quantity' = '8', 'dose in the proof';
  assert v_sig.snapshot_sha256 = encode(sha256(convert_to(v_sig.snapshot::text, 'UTF8')), 'hex'), 'hash of the proof';
  begin
    insert into public.pet_care_signatures (pet_id, owner_id, attestation_version, snapshot, snapshot_sha256)
      values (v_moka, auth.uid(), 'x', '{}', 'x');
    raise exception 'no forged proof';
  exception when insufficient_privilege then null; end;

  -- A changed dose undoes the signature; signed again.
  update public.pet_care set medications = jsonb_set(medications, '{0,quantity}', '9') where pet_id = v_moka;
  assert (select signed_at from public.pet_care where pet_id = v_moka) is null, 'change → unsigned';
  perform public.sign_pet_care(v_moka, 'care-2026-12-09');
  -- The vet is part of the signed sheet since the emergency part (B7, 31/12/2026): changing it asks for a new signature.
  update public.pet_care set vet_name = 'Dr Martin' where pet_id = v_moka;
  assert (select signed_at from public.pet_care where pet_id = v_moka) is null, 'vet change → unsigned';
  perform public.sign_pet_care(v_moka, 'care-2026-12-09');
  -- The microchip is not part of it.
  update public.pet_care set microchip = '250269000000001' where pet_id = v_moka;
  assert (select signed_at from public.pet_care where pet_id = v_moka) is not null, 'microchip change keeps the signature';
  -- A prescription added undoes it.
  insert into public.pet_care_files (pet_id, owner_id, storage_path, file_name, mime, size_bytes)
    values (v_moka, auth.uid(), auth.uid() || '/' || v_moka || '/f1.pdf', 'Ordonnance.pdf', 'application/pdf', 1000);
  assert (select signed_at from public.pet_care where pet_id = v_moka) is null, 'new prescription → unsigned';
  perform public.sign_pet_care(v_moka, 'care-2026-12-09');
  assert (select jsonb_array_length(s.snapshot -> 'files') from public.pet_care_signatures s
          join public.pet_care c on c.signature_id = s.id where c.pet_id = v_moka) = 1, 'prescription in the proof';

  -- Pistou: nothing to report, signed too ("Non, aucun").
  insert into public.pet_care (pet_id) values (v_pistou);
  perform public.sign_pet_care(v_pistou, 'care-2026-12-09');

  -- A stranger neither signs nor reads.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000ee03'); set local role authenticated;
  begin
    perform public.sign_pet_care(v_moka, 'care-2026-12-09');
    raise exception 'a stranger must not sign';
  exception when raise_exception then assert sqlerrm = 'FORBIDDEN', sqlerrm; end;
  assert (select count(*) from public.pet_care_signatures) = 0, 'a stranger reads no proof';
  assert (select count(*) from public.pet_care_files) = 0, 'a stranger reads no prescription';

  -- Requests: Pistou alone (nothing to see), then Moka.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000ee01'); set local role authenticated;
  v_req := public.create_booking_request(array[v_pistou]::uuid[], 'boarding', current_date + 20, 3,
    array['00000000-0000-0000-0000-00000000ee02']::uuid[], 7000);
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000ee02'); set local role authenticated;
  perform public.respond_to_offer(v_req, '00000000-0000-0000-0000-00000000ee02', 'accept');
  reset role;
  select id into v_m from public.missions where request_id = v_req;
  update public.missions set status = 'confirmed' where id = v_m;
  perform pg_temp.act('00000000-0000-0000-0000-00000000ee02'); set local role authenticated;
  assert jsonb_array_length(public.mission_care_sheets(v_m)) = 1, 'the Pet Sitter reads the sheet';
  assert (select count(*) from public.my_unread_care_missions()) = 0, 'nothing to see: no alert';

  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000ee01'); set local role authenticated;
  v_req := public.create_booking_request(array[v_moka]::uuid[], 'boarding', current_date + 40, 3,
    array['00000000-0000-0000-0000-00000000ee02']::uuid[], 7000);
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000ee02'); set local role authenticated;
  perform public.respond_to_offer(v_req, '00000000-0000-0000-0000-00000000ee02', 'accept');
  reset role;
  select id into v_m from public.missions where request_id = v_req;
  perform pg_temp.act('00000000-0000-0000-0000-00000000ee02'); set local role authenticated;
  begin
    perform public.mission_care_sheets(v_m);
    raise exception 'not before confirmation';
  exception when raise_exception then assert sqlerrm = 'MISSION_NOT_CONFIRMED', sqlerrm; end;
  assert (select count(*) from public.pet_care_files) = 0, 'no prescription before confirmation';
  reset role;
  update public.missions set status = 'confirmed' where id = v_m;
  -- The Owner changes the dose after the mission: the Pet Sitter still sees the signed copy.
  perform pg_temp.act('00000000-0000-0000-0000-00000000ee01'); set local role authenticated;
  update public.pet_care set medications = jsonb_set(medications, '{0,quantity}', '10') where pet_id = v_moka;
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000ee02'); set local role authenticated;
  v_sheets := public.mission_care_sheets(v_m);
  assert v_sheets -> 0 -> 'medications' -> 0 ->> 'quantity' = '9', 'signed copy, not the unsigned change';
  assert v_sheets -> 0 ->> 'signed_at' is not null, 'signed date';
  assert (select count(*) from public.pet_care_files) = 1, 'the Pet Sitter reads the prescription';
  assert (select count(*) from public.my_unread_care_missions()) = 1, 'something to see: alert';
  perform public.mark_care_read(v_m);
  perform public.mark_care_read(v_m);
  assert (select count(*) from public.my_unread_care_missions()) = 0, 'read: no more alert';
  reset role;
  assert (select count(*) from public.mission_events where mission_id = v_m and kind = 'care_read') = 1, 'one care_read event';
  perform pg_temp.act('00000000-0000-0000-0000-00000000ee01'); set local role authenticated;
  begin
    perform public.mark_care_read(v_m);
    raise exception 'only the Pet Sitter says they read it';
  exception when raise_exception then assert sqlerrm = 'FORBIDDEN', sqlerrm; end;
  reset role;

  -- The proof outlives the pet.
  delete from public.pets where id = v_moka;
  assert (select count(*) from public.pet_care_signatures where owner_id = '00000000-0000-0000-0000-00000000ee01'
          and pet_id is null) >= 3, 'proofs kept';
  raise notice 'care sheet: explicit doses, signed with a proof, unsigned on change, required to request, signed copy read by the Pet Sitter, alert only with something to see';
end $$;
rollback;
