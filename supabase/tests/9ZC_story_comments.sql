-- Comments on Pro stories (08/12/2026): public to the members who can read the story, written only on a live story,
-- by Pet Sitters and Owner Club members, cleaned, never with an e-mail or a phone number, deleted by their author or by
-- the Pet Sitter of the story, gone with the story and with a closed account.
begin;
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000dc01'), -- owner Ana
  ('00000000-0000-0000-0000-00000000dc02'), -- sitter Paul, Pro
  ('00000000-0000-0000-0000-00000000dc03'), -- sitter Max (free)
  ('00000000-0000-0000-0000-00000000dc04'); -- owner Léa, not in the Club
insert into public.profiles (id, role, first_name, city_id, country) values
  ('00000000-0000-0000-0000-00000000dc01', 'owner', 'Ana', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000dc02', 'sitter', 'Paul', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000dc03', 'sitter', 'Max', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000dc04', 'owner', 'Léa', 'paris', 'FR');
update public.profiles set club_until = now() + interval '1 year' where id = '00000000-0000-0000-0000-00000000dc01';
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000dc02', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}');
select public.pro_sync_subscription('00000000-0000-0000-0000-00000000dc02', 'stripe', 'monthly', 'EUR', 'active', now() + interval '30 days', false, 'sub_comment_paul');

do $$
declare v_story uuid; v_photo uuid; v_ana uuid; v_max uuid; n integer;
begin
  perform pg_temp.act('00000000-0000-0000-0000-00000000dc02'); set local role authenticated;
  insert into public.sitter_showcase_photos (sitter_id, storage_path, kind) values (auth.uid(), '00000000-0000-0000-0000-00000000dc02/s1.jpg', 'story') returning id into v_story;
  insert into public.sitter_showcase_photos (sitter_id, storage_path) values (auth.uid(), '00000000-0000-0000-0000-00000000dc02/g1.jpg') returning id into v_photo;

  -- Léa (Owner, not in the Club) cannot comment.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000dc04'); set local role authenticated;
  begin
    insert into public.story_comments (photo_id, author_id, body) values (v_story, auth.uid(), 'Coucou');
    raise exception 'an Owner outside the Club must not comment';
  exception when raise_exception then assert sqlerrm = 'CLUB_REQUIRED', sqlerrm; end;

  -- Ana (Owner Club) comments the story (cleaned); a gallery photo takes no comment; nobody writes in someone else's name.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000dc01'); set local role authenticated;
  insert into public.story_comments (photo_id, author_id, body) values (v_story, auth.uid(), '  Trop <b>mignons</b> !  ') returning id into v_ana;
  assert (select body from public.story_comments where id = v_ana) = 'Trop mignons !', 'comment cleaned';
  begin
    insert into public.story_comments (photo_id, author_id, body) values (v_photo, auth.uid(), 'Galerie');
    raise exception 'a gallery photo must not take a comment';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.story_comments (photo_id, author_id, body) values (v_story, '00000000-0000-0000-0000-00000000dc03', 'Faux');
    raise exception 'no comment in someone else''s name';
  exception when insufficient_privilege then null; end;

  -- No e-mail, no phone number, however written; prices, dates and handles pass.
  declare bad text; ok text;
  begin
    foreach bad in array array['Écrivez-moi : julie.dupont@gmail.com', 'julie arobase orange point fr', 'julie (at) free [dot] fr',
      'mon hotmail : julie41', 'Appelez le 06 12 34 56 78', 'whatsapp +33 6 12 34 56 78', 'tel 079.123.45.67', '0612345678'] loop
      begin
        insert into public.story_comments (photo_id, author_id, body) values (v_story, auth.uid(), bad);
        raise exception 'contact details must be refused: %', bad;
      exception when raise_exception then assert sqlerrm = 'CONTACT_NOT_ALLOWED', bad || ' → ' || sqlerrm; end;
    end loop;
    foreach ok in array array['Merci @Julie41. Belle balade !', 'Garde du 18/12/2026 au 01/01/2027, 269,00 €', 'Moka at home, super', 'Rendez-vous à 8 h 30'] loop
      assert not private.has_contact(ok), 'false positive: ' || ok;
    end loop;
  end;

  -- Max (Pet Sitter) reads it (public) but cannot delete it; his own he can.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000dc03'); set local role authenticated;
  assert (select count(*) from public.story_comments where photo_id = v_story) = 1, 'public comments';
  delete from public.story_comments where id = v_ana;
  assert (select count(*) from public.story_comments where id = v_ana) = 1, 'only the author or the Pet Sitter deletes';
  insert into public.story_comments (photo_id, author_id, body) values (v_story, auth.uid(), 'Belle balade') returning id into v_max;
  delete from public.story_comments where id = v_max;
  assert (select count(*) from public.story_comments where id = v_max) = 0, 'the author deletes their comment';

  -- Paul deletes any comment of his story.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-00000000dc02'); set local role authenticated;
  delete from public.story_comments where id = v_ana;
  assert (select count(*) from public.story_comments where id = v_ana) = 0, 'the Pet Sitter deletes a comment of their story';

  -- An expired story takes no new comment.
  reset role;
  update public.sitter_showcase_photos set expires_at = now() - interval '1 minute' where id = v_story;
  perform pg_temp.act('00000000-0000-0000-0000-00000000dc01'); set local role authenticated;
  begin
    insert into public.story_comments (photo_id, author_id, body) values (v_story, auth.uid(), 'Trop tard');
    raise exception 'no comment on an expired story';
  exception when insufficient_privilege then null; end;

  -- A closed account takes its comments; a deleted story takes all of them.
  reset role;
  update public.sitter_showcase_photos set expires_at = now() + interval '1 hour' where id = v_story;
  insert into public.story_comments (photo_id, author_id, body) values (v_story, '00000000-0000-0000-0000-00000000dc01', 'A'), (v_story, '00000000-0000-0000-0000-00000000dc03', 'B');
  update public.profiles set deleted_at = now() where id = '00000000-0000-0000-0000-00000000dc01';
  assert (select count(*) from public.story_comments where author_id = '00000000-0000-0000-0000-00000000dc01') = 0, 'closed account: comments gone';
  delete from public.sitter_showcase_photos where id = v_story;
  get diagnostics n = row_count;
  assert (select count(*) from public.story_comments) = 0, 'story deleted: comments gone';
  raise notice 'story comments: public, live stories only, Pet Sitters and Owner Club only, no e-mail or phone, cleaned, deleted by author or Pet Sitter, gone with the story and a closed account';
end $$;
rollback;
