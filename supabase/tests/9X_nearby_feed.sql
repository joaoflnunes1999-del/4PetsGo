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
  -- Since 08/12/2026 the feed holds only Pro content: pets' photos never appear in it (own, near or followed).
  assert (select count(*) from public.nearby_feed() where pet_id is not null) = 0, 'no pet photos in the feed';

  -- Léa, in Lyon (~390 km): she cannot read Olga's zone.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000aa02'); set local role authenticated;
  insert into public.member_areas (member_id, lat, lng) values (auth.uid(), 45.764, 4.8357);
  assert (select count(*) from public.member_areas) = 1, 'a member reads only their own zone';

  -- Tom, Pet Sitter in Lyon, follows Noisette: still no pet photos in his feed.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000aa04'); set local role authenticated;
  insert into public.pet_follows (follower_id, pet_id) values (auth.uid(), '00000000-0000-0000-0000-00000000ab01');
  assert (select count(*) from public.nearby_feed() where pet_id is not null) = 0, 'followed pets: not in the feed either';
  reset role;
  -- A closed account keeps no zone.
  update public.profiles set deleted_at = now() where id = '00000000-0000-0000-0000-00000000aa02';
  assert not exists (select 1 from public.member_areas where member_id = '00000000-0000-0000-0000-00000000aa02'), 'zone dropped at closing';
  raise notice 'nearby feed: no pet photos (Pro only since 08/12/2026), zone rounded, private, dropped at closing';
end $$;
rollback;
