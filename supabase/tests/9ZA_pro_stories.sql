-- Stories and shared photos for the Pet Sitters Pro only (08/12/2026): stories in « Ma vitrine » (24 h by the server,
-- 10 live, not counted in the 12 gallery photos, Pro only), seen in the feed of Owners and Pet Sitters within 30 km
-- while live, unreadable once expired, purged from the `showcase` bucket; likes on Pro photos, each for oneself.
begin;
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000da01'), -- owner Ana, Paris
  ('00000000-0000-0000-0000-00000000da02'), -- sitter Paul, Paris, Pro
  ('00000000-0000-0000-0000-00000000da03'), -- sitter Rita, Paris, free
  ('00000000-0000-0000-0000-00000000da04'); -- owner Max, Lyon
insert into public.profiles (id, role, first_name, city_id, country) values
  ('00000000-0000-0000-0000-00000000da01', 'owner', 'Ana', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000da02', 'sitter', 'Paul', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000da03', 'sitter', 'Rita', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000da04', 'owner', 'Max', 'lyon', 'FR');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000da02', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}'),
  ('00000000-0000-0000-0000-00000000da03', 30, 48.85, 2.33, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}');
select public.pro_sync_subscription('00000000-0000-0000-0000-00000000da02', 'stripe', 'monthly', 'EUR', 'active', now() + interval '30 days', false, 'sub_story_paul');
insert into public.member_areas (member_id, lat, lng) values
  ('00000000-0000-0000-0000-00000000da01', 48.86, 2.35), ('00000000-0000-0000-0000-00000000da04', 45.76, 4.84);

do $$
declare v_story uuid; v_photo uuid; r record; i integer;
begin
  -- Paul (Pro): a story, 24 h set by the server whatever is sent; kind fixed.
  perform pg_temp.act('00000000-0000-0000-0000-00000000da02'); set local role authenticated;
  insert into public.sitter_showcase_photos (sitter_id, storage_path, thumb_path, kind, expires_at, caption)
  values (auth.uid(), '00000000-0000-0000-0000-00000000da02/s1.jpg', '00000000-0000-0000-0000-00000000da02/s1_t.jpg', 'story', now() + interval '30 days', 'Balade')
  returning id into v_story;
  select * into r from public.sitter_showcase_photos where id = v_story;
  assert r.expires_at between now() + interval '23 hours 59 minutes' and now() + interval '24 hours 1 minute', 'the server sets 24 h';
  update public.sitter_showcase_photos set kind = 'showcase', expires_at = null where id = v_story;
  assert (select kind from public.sitter_showcase_photos where id = v_story) = 'story', 'a story stays a story';
  -- 12 gallery photos still possible next to the story; then SHOWCASE_FULL.
  for i in 1..12 loop
    insert into public.sitter_showcase_photos (sitter_id, storage_path) values (auth.uid(), format('00000000-0000-0000-0000-00000000da02/g%s.jpg', i))
    returning id into v_photo;
  end loop;
  begin
    insert into public.sitter_showcase_photos (sitter_id, storage_path) values (auth.uid(), '00000000-0000-0000-0000-00000000da02/g13.jpg');
    assert false, 'a 13th gallery photo is refused';
  exception when raise_exception then assert sqlerrm = 'SHOWCASE_FULL', sqlerrm; end;
  -- 10 live stories at most.
  for i in 2..10 loop
    insert into public.sitter_showcase_photos (sitter_id, storage_path, kind) values (auth.uid(), format('00000000-0000-0000-0000-00000000da02/s%s.jpg', i), 'story');
  end loop;
  begin
    insert into public.sitter_showcase_photos (sitter_id, storage_path, kind) values (auth.uid(), '00000000-0000-0000-0000-00000000da02/s11.jpg', 'story');
    assert false, 'an 11th live story is refused';
  exception when raise_exception then assert sqlerrm = 'STORIES_FULL', sqlerrm; end;
  -- His own content is in his feed.
  assert (select count(*) from public.nearby_feed() where photo_id = v_story and photo_kind = 'story') = 1, 'own story in one''s feed';

  -- Rita (free): no story.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000da03'); set local role authenticated;
  begin
    insert into public.sitter_showcase_photos (sitter_id, storage_path, kind) values (auth.uid(), '00000000-0000-0000-0000-00000000da03/s1.jpg', 'story');
    assert false, 'a free Pet Sitter cannot publish a story';
  exception when insufficient_privilege then null; end;
  -- Rita sees Paul's story (Pet Sitters see the other Pros).
  assert (select count(*) from public.nearby_feed() where photo_id = v_story) = 1, 'Pet Sitter: other Pros'' stories';

  -- Ana (Owner, Paris): story with its kind and expiry, the gallery photos of the last 24 h; she likes the story.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000da01'); set local role authenticated;
  select * into r from public.nearby_feed() where photo_id = v_story;
  assert r.kind = 'sitter' and r.photo_kind = 'story' and r.expires_at > now() and r.thumb_path like '%_t.jpg' and r.caption = 'Balade', 'story in the Owner''s feed';
  assert (select count(*) from public.nearby_feed(60) where photo_kind = 'showcase' and owner_id = '00000000-0000-0000-0000-00000000da02') = 12, 'new gallery photos in the feed';
  insert into public.showcase_likes (photo_id, member_id) values (v_story, auth.uid());
  begin
    insert into public.showcase_likes (photo_id, member_id) values (v_story, '00000000-0000-0000-0000-00000000da04');
    assert false, 'a like is only for oneself';
  exception when insufficient_privilege then null; end;
  assert (select count(*) from public.showcase_likes where photo_id = v_story) = 1, 'likes readable';

  -- Max (Owner, Lyon): beyond 30 km.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000da04'); set local role authenticated;
  assert (select count(*) from public.nearby_feed() where owner_id = '00000000-0000-0000-0000-00000000da02') = 0, 'beyond 30 km: nothing';

  -- 25 h later (simulated): gone for others, in the purge list (bucket showcase), purged with its likes.
  reset role;
  update public.sitter_showcase_photos set expires_at = now() - interval '1 hour' where id = v_story;
  perform pg_temp.act('00000000-0000-0000-0000-00000000da01'); set local role authenticated;
  assert (select count(*) from public.sitter_showcase_photos where id = v_story) = 0, 'an expired story is unreadable';
  assert (select count(*) from public.nearby_feed() where photo_id = v_story) = 0, 'an expired story leaves the feed';
  reset role;
  select * into r from public.stories_to_purge() where id = v_story;
  assert r.bucket = 'showcase' and r.thumb_path is not null, 'in the purge list with its bucket';
  assert public.stories_purged(array[v_story]) = 1, 'purged';
  assert not exists (select 1 from public.showcase_likes where photo_id = v_story), 'likes gone with it';
  assert (select count(*) from public.sitter_showcase_photos where sitter_id = '00000000-0000-0000-0000-00000000da02' and kind = 'showcase') = 12, 'gallery untouched';

  -- Pro ends: stories leave the feed.
  perform public.pro_sync_subscription('00000000-0000-0000-0000-00000000da02', 'stripe', 'monthly', 'EUR', 'canceled', now() - interval '1 minute', false, 'sub_story_paul');
  perform pg_temp.act('00000000-0000-0000-0000-00000000da01'); set local role authenticated;
  assert (select count(*) from public.nearby_feed() where owner_id = '00000000-0000-0000-0000-00000000da02') = 0, 'no longer Pro: out of the feed';
  reset role;
  raise notice 'pro stories: 24 h, 10 live, gallery of 12 apart, Pro only, feed for Owners and Pet Sitters within 30 km, likes, purge from showcase';
end $$;
rollback;
