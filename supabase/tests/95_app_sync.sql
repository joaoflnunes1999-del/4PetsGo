-- Account sync of the app (src/features/sync/rows.ts, src/lib/remote.ts): the rows the app sends, the way the API
-- writes them (insert, then upsert = insert … on conflict do update), are accepted for the member and refused for
-- anyone else; the username never changes; deleting the profile removes everything.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare
  v_owner uuid := '00000000-0000-0000-0000-00000000f101';
  v_sitter uuid := '00000000-0000-0000-0000-00000000f102';
  v_other uuid := '00000000-0000-0000-0000-00000000f103';
  v_pet uuid := '00000000-0000-4000-8000-0000000000a1';
  v_photo uuid := '00000000-0000-4000-8000-0000000000b1';
  v_ok boolean;
  v_handle text;
begin
  insert into auth.users (id) values (v_owner), (v_sitter), (v_other);

  -- Owner: profile with the username made on the device, then pet, care sheet, photo and main photo.
  perform pg_temp.act(v_owner::text); set local role authenticated;
  -- (The API inserts exactly the columns of the row the app sends: the others take their defaults.)
  insert into public.profiles (id, role, first_name, city_id, country, handle) values (v_owner, 'owner', 'Julie', 'paris', 'FR', 'Juliesync41');
  insert into public.pets (id, owner_id, name, species, breed_id, birth_date, estimated_age_years, sex, weight_kg, bio, main_photo_id, personality, routine)
    values (v_pet, v_owner, 'Pistache', 'dog', 'dog-beagle', null, 3, 'male', 12.5, null, null, '{"traits":["calme"],"energy":"medium"}', '{"walks":"2 par jour"}');
  insert into public.pet_care (pet_id, vet_name, vet_phone, vet_address, microchip, medications)
    values (v_pet, 'Dr Martin', null, null, null, '[]')
    on conflict (pet_id) do update set vet_name = excluded.vet_name, medications = excluded.medications;
  insert into public.pet_photos (id, pet_id, owner_id, storage_path, width, height, caption)
    values (v_photo, v_pet, v_owner, v_owner || '/' || v_pet || '/' || v_photo || '.jpg', 1200, 1200, null);
  insert into public.pets (id, owner_id, name, species, breed_id, weight_kg, main_photo_id, personality, routine)
    values (v_pet, v_owner, 'Pistou', 'dog', 'dog-beagle', 12.5, v_photo, '{"traits":[]}', '{}')
    on conflict (id) do update set name = excluded.name, main_photo_id = excluded.main_photo_id;
  -- Profile update from the device never carries the username.
  update public.profiles set first_name = 'Julie', city_id = 'lyon', country = 'FR' where id = v_owner;
  reset role;
  assert (select name from public.pets where id = v_pet) = 'Pistou', 'pet upserted';
  assert (select main_photo_id from public.pets where id = v_pet) = v_photo, 'main photo linked';
  select handle into v_handle from public.profiles where id = v_owner;
  assert v_handle = 'Juliesync41', 'username kept';

  -- Nobody else can write the owner's pet or its photos.
  perform pg_temp.act(v_other::text); set local role authenticated;
  update public.pets set name = 'Volé' where id = v_pet;
  begin
    insert into public.pet_photos (id, pet_id, owner_id, storage_path) values (gen_random_uuid(), v_pet, v_owner, v_owner || '/x/y.jpg');
    v_ok := false;
  exception when others then v_ok := true;
  end;
  reset role;
  assert v_ok, 'photo for someone else refused';
  assert (select name from public.pets where id = v_pet) = 'Pistou', 'other member cannot rename the pet';

  -- A username taken meanwhile: refused, and without one the server makes a new one.
  perform pg_temp.act(v_other::text); set local role authenticated;
  begin
    insert into public.profiles (id, role, first_name, city_id, country, handle) values (v_other, 'owner', 'Julie', 'paris', 'FR', 'juliesync41');
    v_ok := false;
  exception when others then v_ok := sqlerrm = 'HANDLE_TAKEN';
  end;
  insert into public.profiles (id, role, first_name, city_id, country, handle) values (v_other, 'owner', 'Julie', 'paris', 'FR', null);
  reset role;
  assert v_ok, 'taken username refused';
  assert (select handle from public.profiles where id = v_other) ~ '^Julie[0-9]{2,4}$', 'server-made username';

  -- Sitter: public profile (rounded position, home), services upserted, a removed service deleted, personal details.
  perform pg_temp.act(v_sitter::text); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country, handle) values (v_sitter, 'sitter', 'Inès', 'geneve', 'CH', 'Inessync30');
  insert into public.sitter_profiles (id, age, bio, experience_years, radius_km, lat, lng, accepted_species, accepted_sizes, home, unavailable_dates)
    values (v_sitter, 30, 'J’adore les chiens.', 4, 10, 46.2, 6.15, array['dog', 'cat'], array['cat', 'dogSmall'],
      '{"housing":"house","surfaceM2":90,"balcony":false,"garden":"fenced","children":false,"canSeparate":true}', array[]::date[])
    on conflict (id) do update set bio = excluded.bio;
  insert into public.sitter_services (sitter_id, type, daily_rates, walk_price_cents, walk_durations_min, max_dogs) values
    (v_sitter, 'boarding', '{"cat":2500,"dogSmall":3500}', null, null, null),
    (v_sitter, 'dogWalking', null, 2000, array[30, 60], 2)
    on conflict (sitter_id, type) do update set daily_rates = excluded.daily_rates;
  delete from public.sitter_services where sitter_id = v_sitter and type not in ('boarding');
  insert into public.personal_details (id, last_name, birth_date, phone) values (v_sitter, 'Dupont', '1995-04-02', '+41791234567')
    on conflict (id) do update set phone = excluded.phone;
  -- Server-owned fields stay out of reach.
  update public.sitter_profiles set paw_points = 9999, identity_verified = true where id = v_sitter;
  reset role;
  assert (select count(*) from public.sitter_services where sitter_id = v_sitter) = 1, 'removed service deleted';
  assert (select paw_points from public.sitter_profiles where id = v_sitter) = 0, 'paw points stay server-owned';

  -- Search: another member reads the sitter's public profile but never their personal details.
  perform pg_temp.act(v_owner::text); set local role authenticated;
  assert (select count(*) from public.sitter_profiles where id = v_sitter) = 1, 'sitter visible in search';
  assert (select count(*) from public.personal_details where id = v_sitter) = 0, 'personal details private';
  -- "Supprimer mon compte et mes données": the profile goes, with pets, care sheet and photos.
  delete from public.profiles where id = v_owner;
  reset role;
  assert not exists (select 1 from public.pets where owner_id = v_owner), 'pets deleted with the profile';
  assert not exists (select 1 from public.pet_photos where owner_id = v_owner), 'photos deleted with the profile';
  assert not exists (select 1 from public.pet_care where pet_id = v_pet), 'care sheet deleted with the pet';
  raise notice 'app account sync: rows accepted, RLS, usernames, server-owned fields, deletion';
end $$;
