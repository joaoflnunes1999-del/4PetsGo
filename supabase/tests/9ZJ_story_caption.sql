-- The description of a story (10/12/2026): kept with the photo, cleaned, never an e-mail or a phone number.
begin;
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;

insert into auth.users (id) values ('00000000-0000-0000-0000-00000000ca01');
insert into public.profiles (id, role, first_name, city_id, country) values ('00000000-0000-0000-0000-00000000ca01', 'sitter', 'Paul', 'paris', 'FR');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000ca01', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}');
select public.pro_sync_subscription('00000000-0000-0000-0000-00000000ca01', 'stripe', 'monthly', 'EUR', 'active', now() + interval '30 days', false, 'sub_caption_paul');

do $$
declare v_story uuid; v_caption text;
begin
  perform pg_temp.act('00000000-0000-0000-0000-00000000ca01'); set local role authenticated;
  insert into public.sitter_showcase_photos (sitter_id, storage_path, kind, caption)
    values (auth.uid(), '00000000-0000-0000-0000-00000000ca01/s1.jpg', 'story', '  Voici la garde <b>de la semaine</b> ')
    returning id, caption into v_story, v_caption;
  if v_caption <> 'Voici la garde de la semaine' then raise exception 'caption not cleaned: %', v_caption; end if;
  begin
    insert into public.sitter_showcase_photos (sitter_id, storage_path, kind, caption)
      values (auth.uid(), '00000000-0000-0000-0000-00000000ca01/s2.jpg', 'story', 'Appelez-moi au 06 12 34 56 78');
    raise exception 'phone number accepted in a caption';
  exception when others then
    if sqlerrm <> 'CAPTION_CONTACT_NOT_ALLOWED' then raise; end if;
  end;
  begin
    update public.sitter_showcase_photos set caption = 'paul arobase gmail point com' where id = v_story;
    raise exception 'e-mail accepted in a caption';
  exception when others then
    if sqlerrm <> 'CAPTION_CONTACT_NOT_ALLOWED' then raise; end if;
  end;
  reset role;
  raise notice '✓ story caption: cleaned, no e-mail nor phone number';
end $$;
rollback;
