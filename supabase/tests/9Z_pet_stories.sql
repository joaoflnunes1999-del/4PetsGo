-- Stories of 24 h and a profile of 6 photos: kind fixed, story expiry set by the server, 6 profile photos at most,
-- a story never main photo, expired stories unreadable by others and in the purge list, feed with kinds, thumbnail
-- and the Owner Club crown.
begin;
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000ca01'), -- owner Iris, Paris, Owner Club
  ('00000000-0000-0000-0000-00000000ca02'); -- owner Léo, Paris
insert into public.profiles (id, role, first_name, city_id, country) values
  ('00000000-0000-0000-0000-00000000ca01', 'owner', 'Iris', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000ca02', 'owner', 'Leo', 'paris', 'FR');
select public.club_sync_subscription('00000000-0000-0000-0000-00000000ca01', 'stripe', 'yearly', 'EUR', 'active', now() + interval '300 days', false, 'sub_story_iris');
insert into public.pets (id, owner_id, name, species, breed_id, weight_kg) values
  ('00000000-0000-0000-0000-00000000cb01', '00000000-0000-0000-0000-00000000ca01', 'Biscuit', 'dog', 'dog-golden-retriever', 25);
insert into public.member_areas (member_id, lat, lng) values
  ('00000000-0000-0000-0000-00000000ca01', 48.86, 2.35), ('00000000-0000-0000-0000-00000000ca02', 48.87, 2.34);

do $$
declare v_story uuid; r record; i integer;
begin
  perform pg_temp.act('00000000-0000-0000-0000-00000000ca01'); set local role authenticated;
  -- 6 profile photos, then PROFILE_FULL; stories are not counted.
  for i in 1..6 loop
    insert into public.pet_photos (pet_id, storage_path, thumb_path)
    values ('00000000-0000-0000-0000-00000000cb01',
      format('00000000-0000-0000-0000-00000000ca01/00000000-0000-0000-0000-00000000cb01/p%s.jpg', i),
      format('00000000-0000-0000-0000-00000000ca01/00000000-0000-0000-0000-00000000cb01/p%s_t.jpg', i));
  end loop;
  begin
    insert into public.pet_photos (pet_id, storage_path) values ('00000000-0000-0000-0000-00000000cb01', '00000000-0000-0000-0000-00000000ca01/00000000-0000-0000-0000-00000000cb01/p7.jpg');
    assert false, 'a 7th profile photo is refused';
  exception when raise_exception then assert sqlerrm = 'PROFILE_FULL', sqlerrm; end;
  -- Since 08/12/2026, stories are for the Pet Sitters Pro only.
  begin
    insert into public.pet_photos (pet_id, storage_path, kind) values ('00000000-0000-0000-0000-00000000cb01',
      '00000000-0000-0000-0000-00000000ca01/00000000-0000-0000-0000-00000000cb01/s1.jpg', 'story');
    assert false, 'an Owner cannot publish a story';
  exception when raise_exception then assert sqlerrm = 'STORIES_PRO_ONLY', sqlerrm; end;

  -- A story of before 08/12/2026 (made by the server here): never main, kind fixed, expired → purged.
  reset role;
  select id into v_story from public.pet_photos where pet_id = '00000000-0000-0000-0000-00000000cb01' order by storage_path desc limit 1;
  update public.pet_photos set kind = 'story', expires_at = now() + interval '1 hour' where id = v_story;
  perform pg_temp.act('00000000-0000-0000-0000-00000000ca01'); set local role authenticated;
  update public.pet_photos set kind = 'profile', expires_at = null where id = v_story;
  assert (select kind from public.pet_photos where id = v_story) = 'story', 'a story stays a story';
  begin
    update public.pets set main_photo_id = v_story where id = '00000000-0000-0000-0000-00000000cb01';
    assert false, 'a story is never the main photo';
  exception when raise_exception then assert sqlerrm = 'STORY_NOT_MAIN', sqlerrm; end;
  assert (select photos from public.pet_public_counts('00000000-0000-0000-0000-00000000cb01')) = 5, 'counts: profile photos only';

  reset role;
  update public.pet_photos set expires_at = now() - interval '1 hour' where id = v_story;
  perform pg_temp.act('00000000-0000-0000-0000-00000000ca02'); set local role authenticated;
  assert (select count(*) from public.pet_photos where id = v_story) = 0, 'an expired story is unreadable';
  begin
    perform public.stories_to_purge();
    assert false, 'members cannot call the purge';
  exception when insufficient_privilege then null; end;
  reset role;
  assert (select count(*) from public.stories_to_purge() where id = v_story and bucket = 'pet-photos') = 1, 'in the purge list';
  assert public.stories_purged(array[v_story]) = 1, 'purged';
  assert not exists (select 1 from public.pet_photos where id = v_story), 'row gone';
  assert (select count(*) from public.pet_photos where pet_id = '00000000-0000-0000-0000-00000000cb01') = 5, 'profile photos untouched';
  raise notice 'pet photos: 6 profile photos, no new story (Pro only), old stories never main, unreadable once expired, purged';
end $$;
rollback;
