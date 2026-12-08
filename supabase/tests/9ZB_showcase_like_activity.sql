-- The Pet Sitter Pro's bell lists the likes on their own photos and stories (08/12/2026), nobody else's.
begin;
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000db01'), -- owner Ana
  ('00000000-0000-0000-0000-00000000db02'), -- sitter Paul, Pro
  ('00000000-0000-0000-0000-00000000db03'); -- sitter Rita
insert into public.profiles (id, role, first_name, handle, city_id, country) values
  ('00000000-0000-0000-0000-00000000db01', 'owner', 'Ana', 'AnaLike1', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000db02', 'sitter', 'Paul', 'PaulLike2', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000db03', 'sitter', 'Rita', 'RitaLike3', 'paris', 'FR');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000db02', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}'),
  ('00000000-0000-0000-0000-00000000db03', 30, 48.85, 2.33, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}');
select public.pro_sync_subscription('00000000-0000-0000-0000-00000000db02', 'stripe', 'monthly', 'EUR', 'active', now() + interval '30 days', false, 'sub_like_paul');

do $$
declare v_story uuid; v_photo uuid; n integer; r record;
begin
  perform pg_temp.act('00000000-0000-0000-0000-00000000db02'); set local role authenticated;
  insert into public.sitter_showcase_photos (sitter_id, storage_path, kind) values (auth.uid(), '00000000-0000-0000-0000-00000000db02/l1.jpg', 'story') returning id into v_story;
  insert into public.sitter_showcase_photos (sitter_id, storage_path) values (auth.uid(), '00000000-0000-0000-0000-00000000db02/l2.jpg') returning id into v_photo;
  insert into public.showcase_likes (photo_id, member_id) values (v_photo, auth.uid()); -- his own like: not listed
  reset role;

  perform pg_temp.act('00000000-0000-0000-0000-00000000db01'); set local role authenticated;
  insert into public.showcase_likes (photo_id, member_id) values (v_story, auth.uid());
  -- Ana sees nothing: the photos are not hers.
  select count(*) into n from public.showcase_like_activity();
  assert n = 0, 'a member sees only the likes on their own photos';
  reset role;
  perform pg_temp.act('00000000-0000-0000-0000-00000000db03'); set local role authenticated;
  insert into public.showcase_likes (photo_id, member_id) values (v_photo, auth.uid());
  reset role;

  perform pg_temp.act('00000000-0000-0000-0000-00000000db02'); set local role authenticated;
  select count(*) into n from public.showcase_like_activity();
  assert n = 2, 'Paul sees the two likes from others, not his own: ' || n;
  select * into r from public.showcase_like_activity() a where a.member_id = '00000000-0000-0000-0000-00000000db01';
  assert r.kind = 'story' and r.handle = 'AnaLike1', 'the like says it was a story, and who';
  reset role;

  -- Ana deletes her account: her like leaves the list.
  update public.profiles set deleted_at = now() where id = '00000000-0000-0000-0000-00000000db01';
  perform pg_temp.act('00000000-0000-0000-0000-00000000db02'); set local role authenticated;
  select count(*) into n from public.showcase_like_activity();
  assert n = 1, 'a deleted member''s like is not shown';
  reset role;
  raise notice 'pro likes: the Pet Sitter''s bell lists the likes on their own photos and stories, not their own likes, no deleted members';
end $$;

-- anon cannot call it.
do $$
begin
  set local role anon;
  begin
    perform public.showcase_like_activity();
    raise exception 'anon must not call showcase_like_activity';
  exception when insufficient_privilege then null;
  end;
  reset role;
end $$;
rollback;
