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
select public.club_sync_subscription('00000000-0000-0000-0000-00000000ca01', 'stripe', 'EUR', 'active', now() + interval '300 days', false, 'sub_story_iris');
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
  insert into public.pet_photos (pet_id, storage_path, kind, expires_at)
  values ('00000000-0000-0000-0000-00000000cb01', '00000000-0000-0000-0000-00000000ca01/00000000-0000-0000-0000-00000000cb01/s1.jpg', 'story', now() + interval '30 days')
  returning id into v_story;
  select * into r from public.pet_photos where id = v_story;
  assert r.expires_at between now() + interval '23 hours 59 minutes' and now() + interval '24 hours 1 minute', 'the server sets 24 h';
  update public.pet_photos set kind = 'profile', expires_at = null where id = v_story;
  assert (select kind from public.pet_photos where id = v_story) = 'story', 'a story stays a story';
  begin
    update public.pets set main_photo_id = v_story where id = '00000000-0000-0000-0000-00000000cb01';
    assert false, 'a story is never the main photo';
  exception when raise_exception then assert sqlerrm = 'STORY_NOT_MAIN', sqlerrm; end;
  begin
    insert into public.pet_photos (pet_id, storage_path, thumb_path, kind) values ('00000000-0000-0000-0000-00000000cb01',
      '00000000-0000-0000-0000-00000000ca01/00000000-0000-0000-0000-00000000cb01/s2.jpg', '00000000-0000-0000-0000-00000000ca02/x_t.jpg', 'story');
    assert false, 'a thumbnail sits in the owner''s folder';
  exception when raise_exception then assert sqlerrm = 'INVALID_PHOTO', sqlerrm; end;

  -- Léo sees the story and the new profile photos in his feed, with kinds, thumbnail and the Club crown.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000ca02'); set local role authenticated;
  select * into r from public.nearby_feed() where photo_id = v_story;
  assert r.photo_kind = 'story' and r.expires_at > now() and r.owner_club, 'story in the feed, with the crown';
  assert (select count(*) from public.nearby_feed() where pet_id = '00000000-0000-0000-0000-00000000cb01' and photo_kind = 'profile' and thumb_path like '%_t.jpg') = 6,
    'new profile photos in the feed with their thumbnail';
  assert (select photos from public.pet_public_counts('00000000-0000-0000-0000-00000000cb01')) = 6, 'counts: profile photos only';

  -- 25 h later (simulated): gone for Léo, still listed for the owner until the purge, and in the purge list.
  reset role;
  update public.pet_photos set expires_at = now() - interval '1 hour' where id = v_story;
  perform pg_temp.act('00000000-0000-0000-0000-00000000ca02'); set local role authenticated;
  assert (select count(*) from public.pet_photos where id = v_story) = 0, 'an expired story is unreadable';
  assert (select count(*) from public.nearby_feed() where photo_id = v_story) = 0, 'an expired story leaves the feed';
  begin
    perform public.stories_to_purge();
    assert false, 'members cannot call the purge';
  exception when insufficient_privilege then null; end;
  reset role;
  assert (select count(*) from public.stories_to_purge() where id = v_story) = 1, 'in the purge list';
  assert public.stories_purged(array[v_story]) = 1, 'purged';
  assert not exists (select 1 from public.pet_photos where id = v_story), 'row gone';
  assert (select count(*) from public.pet_photos where pet_id = '00000000-0000-0000-0000-00000000cb01') = 6, 'profile photos untouched';
  raise notice 'stories: 24 h by the server, 6 profile photos, never main, unreadable once expired, purge, feed kinds and crown';
end $$;
rollback;
