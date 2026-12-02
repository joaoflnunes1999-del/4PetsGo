-- Likes on pet photos: anyone signed in likes once, only for themselves; the owner sees who and when.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare v_photo uuid := gen_random_uuid(); v_n integer;
begin
  insert into public.pet_photos (id, pet_id, owner_id, storage_path)
  values (v_photo, '00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a1',
          '00000000-0000-0000-0000-0000000000a1/00000000-0000-0000-0000-00000000f001/' || v_photo || '.jpg');

  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  insert into public.photo_likes (photo_id, member_id) values (v_photo, auth.uid());
  begin insert into public.photo_likes (photo_id, member_id) values (v_photo, auth.uid()); assert false, 'one like per member';
  exception when unique_violation then null; end;
  begin insert into public.photo_likes (photo_id, member_id) values (v_photo, '00000000-0000-0000-0000-0000000000c2');
    assert false, 'nobody likes on behalf of someone else';
  exception when insufficient_privilege then null; end;
  select count(*) into v_n from public.photo_like_activity();
  assert v_n = 0, 'c1 owns no photo: no activity';

  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  insert into public.photo_likes (photo_id, member_id) values (v_photo, auth.uid()); -- own like: not an activity
  assert (select count(*) from public.photo_likes where photo_id = v_photo) = 2, 'like count visible to members';
  assert (select count(*) from public.photo_like_activity()) = 1, 'only the other member''s like';
  assert (select pet_name from public.photo_like_activity() limit 1) is not null;
  delete from public.photo_likes where photo_id = v_photo and member_id = '00000000-0000-0000-0000-0000000000c1';
  assert (select count(*) from public.photo_likes where photo_id = v_photo and member_id = '00000000-0000-0000-0000-0000000000c1') = 1,
    'cannot remove someone else''s like';

  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  delete from public.photo_likes where photo_id = v_photo and member_id = auth.uid();
  reset role;
  assert (select count(*) from public.photo_likes where photo_id = v_photo) = 1, 'unlike removes own like';
  delete from public.pet_photos where id = v_photo;
  assert (select count(*) from public.photo_likes where photo_id = v_photo) = 0, 'likes go with the photo';
  raise notice 'photo likes: once per member, only for oneself, owner sees who and when, removed with the photo';
end $$;
