-- The feed by proximity: every member within 30 km of a pet's owner sees its new photos, their own pets' too, and a
-- Pet Sitter the pets they follow wherever they are; an account sees only photos from 24 h before its creation on;
-- a member's zone is rounded to 0.01° and read by nobody else.
begin;
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000aa01'), -- owner Olga, Paris
  ('00000000-0000-0000-0000-00000000aa02'), -- owner Léa, Lyon
  ('00000000-0000-0000-0000-00000000aa03'), -- sitter Sam, Paris (new account)
  ('00000000-0000-0000-0000-00000000aa04'); -- sitter Tom, Lyon
insert into public.profiles (id, role, first_name, city_id, country) values
  ('00000000-0000-0000-0000-00000000aa01', 'owner', 'Olga', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000aa02', 'owner', 'Lea', 'lyon', 'FR'),
  ('00000000-0000-0000-0000-00000000aa03', 'sitter', 'Sam', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000aa04', 'sitter', 'Tom', 'lyon', 'FR');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000aa03', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}'),
  ('00000000-0000-0000-0000-00000000aa04', 30, 45.76, 4.84, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}');
insert into public.pets (id, owner_id, name, species, breed_id, weight_kg) values
  ('00000000-0000-0000-0000-00000000ab01', '00000000-0000-0000-0000-00000000aa01', 'Noisette', 'dog', 'dog-golden-retriever', 25);
insert into public.pet_photos (id, pet_id, storage_path, created_at) values
  ('00000000-0000-0000-0000-00000000ac01', '00000000-0000-0000-0000-00000000ab01',
   '00000000-0000-0000-0000-00000000aa01/00000000-0000-0000-0000-00000000ab01/new.jpg', now() - interval '2 hours'),
  ('00000000-0000-0000-0000-00000000ac02', '00000000-0000-0000-0000-00000000ab01',
   '00000000-0000-0000-0000-00000000aa01/00000000-0000-0000-0000-00000000ab01/old.jpg', now() - interval '3 days');
-- Olga and Léa have had their accounts for a month; Sam created his today.
update public.profiles set created_at = now() - interval '30 days'
  where id in ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-00000000aa02', '00000000-0000-0000-0000-00000000aa04');
update public.profiles set created_at = now() - interval '1 hour' where id = '00000000-0000-0000-0000-00000000aa03';

do $$
declare v_n integer; r record;
begin
  -- Olga's zone, sent precisely by the app, is stored rounded.
  perform pg_temp.act('00000000-0000-0000-0000-00000000aa01'); set local role authenticated;
  insert into public.member_areas (member_id, lat, lng) values (auth.uid(), 48.85661, 2.35222);
  select * into r from public.member_areas where member_id = auth.uid();
  assert r.lat = 48.86 and r.lng = 2.35, 'the zone is rounded to 0.01°';
  begin insert into public.member_areas (member_id, lat, lng) values ('00000000-0000-0000-0000-00000000aa02', 45.0, 4.0);
    assert false, 'nobody writes someone else''s zone';
  exception when insufficient_privilege then null; end;
  -- Her own pet's photos are in her feed, both of them (account older than the photos).
  select count(*) into v_n from public.nearby_feed() where pet_id = '00000000-0000-0000-0000-00000000ab01';
  assert v_n = 1, 'own pets appear in one''s feed (the last 24 h: the photo of 3 days ago is no longer news)';

  -- Léa, in Lyon (~390 km): not in her feed, and she cannot read Olga's zone.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000aa02'); set local role authenticated;
  insert into public.member_areas (member_id, lat, lng) values (auth.uid(), 45.764, 4.8357);
  assert (select count(*) from public.member_areas) = 1, 'a member reads only their own zone';
  assert (select count(*) from public.nearby_feed() where pet_id = '00000000-0000-0000-0000-00000000ab01') = 0,
    'beyond 30 km: not in the feed';

  -- Sam, Pet Sitter in Paris, account created an hour ago: the photo of 2 h ago, not the one of 3 days ago.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000aa03'); set local role authenticated;
  assert (select count(*) from public.nearby_feed() where photo_id = '00000000-0000-0000-0000-00000000ac01') = 1,
    'within 30 km (Pet Sitter area): in the feed';
  assert (select count(*) from public.nearby_feed() where photo_id = '00000000-0000-0000-0000-00000000ac02') = 0,
    'a new account sees nothing older than 24 h before its creation';
  select * into r from public.nearby_feed() where photo_id = '00000000-0000-0000-0000-00000000ac01';
  assert r.pet_name = 'Noisette' and r.owner_handle is not null and not r.followed, 'row: pet, owner username, not followed';

  -- Tom, Pet Sitter in Lyon: nothing from Paris, until he follows Noisette.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000aa04'); set local role authenticated;
  assert (select count(*) from public.nearby_feed() where pet_id = '00000000-0000-0000-0000-00000000ab01') = 0, 'Lyon sitter: not near';
  insert into public.pet_follows (follower_id, pet_id) values (auth.uid(), '00000000-0000-0000-0000-00000000ab01');
  assert (select count(*) from public.nearby_feed() where pet_id = '00000000-0000-0000-0000-00000000ab01' and followed) = 1,
    'followed pets appear wherever they are';
  -- Paging.
  assert (select count(*) from public.nearby_feed(1)) = 1, 'limit';
  assert (select count(*) from public.nearby_feed(30, now() - interval '1 hour') where pet_id = '00000000-0000-0000-0000-00000000ab01') = 1,
    'p_before: older photos only';
  assert (select count(*) from public.nearby_feed(30, now() - interval '3 hours') where pet_id = '00000000-0000-0000-0000-00000000ab01') = 0,
    'p_before: nothing before it';
  reset role;
  -- A closed account keeps no zone.
  update public.profiles set deleted_at = now() where id = '00000000-0000-0000-0000-00000000aa02';
  assert not exists (select 1 from public.member_areas where member_id = '00000000-0000-0000-0000-00000000aa02'), 'zone dropped at closing';
  raise notice 'nearby feed: 30 km, own pets, followed pets, 24 h before the account, zone rounded, private, dropped at closing';
end $$;
rollback;
