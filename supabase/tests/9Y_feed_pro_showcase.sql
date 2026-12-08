-- Owners' feed: the showcase photos of the Pet Sitters Pro within 30 km, only while Pro, never for Pet Sitters,
-- never beyond 30 km, from 24 h before the Owner's account.
begin;
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000ba01'), -- owner Nina, Paris
  ('00000000-0000-0000-0000-00000000ba02'), -- sitter Paul, Paris, Pro
  ('00000000-0000-0000-0000-00000000ba03'), -- sitter Rita, Paris, free
  ('00000000-0000-0000-0000-00000000ba04'), -- sitter Hugo, Lyon, Pro
  ('00000000-0000-0000-0000-00000000ba05'); -- owner Zoé, Paris, new account
insert into public.profiles (id, role, first_name, city_id, country) values
  ('00000000-0000-0000-0000-00000000ba01', 'owner', 'Nina', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000ba02', 'sitter', 'Paul', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000ba03', 'sitter', 'Rita', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000ba04', 'sitter', 'Hugo', 'lyon', 'FR'),
  ('00000000-0000-0000-0000-00000000ba05', 'owner', 'Zoe', 'paris', 'FR');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000ba02', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}'),
  ('00000000-0000-0000-0000-00000000ba03', 30, 48.85, 2.33, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}'),
  ('00000000-0000-0000-0000-00000000ba04', 30, 45.76, 4.84, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}');
select public.pro_sync_subscription('00000000-0000-0000-0000-00000000ba02', 'stripe', 'monthly', 'EUR', 'active', now() + interval '30 days', false, 'sub_feed_paul');
select public.pro_sync_subscription('00000000-0000-0000-0000-00000000ba04', 'stripe', 'monthly', 'EUR', 'active', now() + interval '30 days', false, 'sub_feed_hugo');
insert into public.sitter_showcase_photos (id, sitter_id, storage_path, caption, created_at) values
  ('00000000-0000-0000-0000-00000000bc02', '00000000-0000-0000-0000-00000000ba02', '00000000-0000-0000-0000-00000000ba02/a.jpg', 'Balade en forêt', now() - interval '3 hours'),
  ('00000000-0000-0000-0000-00000000bc12', '00000000-0000-0000-0000-00000000ba02', '00000000-0000-0000-0000-00000000ba02/old.jpg', null, now() - interval '5 days'),
  ('00000000-0000-0000-0000-00000000bc03', '00000000-0000-0000-0000-00000000ba03', '00000000-0000-0000-0000-00000000ba03/a.jpg', null, now() - interval '3 hours'),
  ('00000000-0000-0000-0000-00000000bc04', '00000000-0000-0000-0000-00000000ba04', '00000000-0000-0000-0000-00000000ba04/a.jpg', null, now() - interval '3 hours');
update public.profiles set created_at = now() - interval '30 days' where id = '00000000-0000-0000-0000-00000000ba01';
update public.profiles set created_at = now() - interval '1 hour' where id = '00000000-0000-0000-0000-00000000ba05';

do $$
declare r record;
begin
  -- Nina, Owner in Paris: Paul (Pro, Paris) yes, Rita (free) no, Hugo (Pro, Lyon) no.
  perform pg_temp.act('00000000-0000-0000-0000-00000000ba01'); set local role authenticated;
  assert (select count(*) from public.nearby_feed() where kind = 'sitter') = 0, 'no zone yet: nothing near';
  insert into public.member_areas (member_id, lat, lng) values (auth.uid(), 48.8566, 2.3522);
  select * into r from public.nearby_feed() where photo_id = '00000000-0000-0000-0000-00000000bc02';
  assert r.kind = 'sitter' and r.owner_id = '00000000-0000-0000-0000-00000000ba02' and r.pet_id is null
    and r.pet_name = 'Paul' and r.owner_handle is not null and r.caption = 'Balade en forêt', 'Pro within 30 km: in the feed';
  assert (select count(*) from public.nearby_feed() where photo_id = '00000000-0000-0000-0000-00000000bc12') = 0, 'the feed is the last 24 h';
  assert (select count(*) from public.nearby_feed() where owner_id = '00000000-0000-0000-0000-00000000ba03') = 0, 'a free Pet Sitter: not in the feed';
  assert (select count(*) from public.nearby_feed() where owner_id = '00000000-0000-0000-0000-00000000ba04') = 0, 'beyond 30 km: not in the feed';

  -- Zoé, a new Owner account: only from 24 h before it.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000ba05'); set local role authenticated;
  insert into public.member_areas (member_id, lat, lng) values (auth.uid(), 48.86, 2.35);
  assert (select count(*) from public.nearby_feed() where photo_id = '00000000-0000-0000-0000-00000000bc02') = 1, 'new account: recent photo';
  assert (select count(*) from public.nearby_feed() where photo_id = '00000000-0000-0000-0000-00000000bc12') = 0, 'new account: nothing older than 24 h before it';

  -- Pet Sitters see the other Pros' content too (08/12/2026).
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000ba03'); set local role authenticated;
  assert (select count(*) from public.nearby_feed() where photo_id = '00000000-0000-0000-0000-00000000bc02') = 1, 'Pet Sitters: other Pros near them';

  -- Pro ends: the photos leave the feed.
  reset role;
  perform public.pro_sync_subscription('00000000-0000-0000-0000-00000000ba02', 'stripe', 'monthly', 'EUR', 'canceled', now() - interval '1 minute', false, 'sub_feed_paul');
  perform pg_temp.act('00000000-0000-0000-0000-00000000ba01'); set local role authenticated;
  assert (select count(*) from public.nearby_feed() where owner_id = '00000000-0000-0000-0000-00000000ba02') = 0, 'no longer Pro: out of the feed';
  reset role;
  raise notice 'feed: Pet Sitters Pro showcase for Owners within 30 km, only while Pro, 24 h before the account';
end $$;
rollback;
