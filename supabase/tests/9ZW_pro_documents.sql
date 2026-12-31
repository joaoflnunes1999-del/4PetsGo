-- Professional documents (block B2, 31/12/2026): professionals only, own folder, valid date; the admin (second factor)
-- validates or refuses with a reason; the badge needs both documents validated and valid; a validated renewal
-- replaces the old one; going back to « particulier » or closing the account drops them; the purge lists them.
begin;
create or replace function pg_temp.act(p_uid text, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
end $$;

insert into auth.users (id) values ('00000000-0000-0000-0000-00000000e801'), ('00000000-0000-0000-0000-00000000e8ad'), ('00000000-0000-0000-0000-00000000e802');
insert into public.profiles (id, role, first_name, city_id, country) values
  ('00000000-0000-0000-0000-00000000e801', 'sitter', 'Paul', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000e802', 'owner', 'Ana', 'paris', 'FR');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000e801', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall}');
insert into private.admins (user_id) values ('00000000-0000-0000-0000-00000000e8ad');

do $$
declare v_ins uuid; v_qual uuid; v_new uuid; v_list jsonb;
  v_s constant text := '00000000-0000-0000-0000-00000000e801';
  v_admin constant text := '00000000-0000-0000-0000-00000000e8ad';
begin
  perform pg_temp.act(v_s); set local role authenticated;
  begin
    insert into public.sitter_documents (sitter_id, kind, storage_path, file_name, mime, size_bytes, expires_on)
      values (v_s::uuid, 'insurance', v_s || '/a.pdf', 'rc.pdf', 'application/pdf', 1000, current_date + 300);
    assert false, 'individual';
  exception when raise_exception then assert sqlerrm = 'PROFESSIONAL_ONLY', sqlerrm; end;
  reset role;
  update public.sitter_profiles set sitter_status = 'professional' where id = v_s::uuid;

  perform pg_temp.act(v_s); set local role authenticated;
  begin
    insert into public.sitter_documents (sitter_id, kind, storage_path, file_name, mime, size_bytes, expires_on)
      values (v_s::uuid, 'insurance', '00000000-0000-0000-0000-00000000e802/a.pdf', 'rc.pdf', 'application/pdf', 1000, current_date + 300);
    assert false, 'other folder';
  exception when raise_exception then assert sqlerrm = 'INVALID_PATH', sqlerrm; end;
  begin
    insert into public.sitter_documents (sitter_id, kind, storage_path, file_name, mime, size_bytes, expires_on)
      values (v_s::uuid, 'insurance', v_s || '/a.pdf', 'rc.pdf', 'application/pdf', 1000, current_date - 1);
    assert false, 'expired';
  exception when raise_exception then assert sqlerrm = 'DOCUMENT_EXPIRED', sqlerrm; end;
  insert into public.sitter_documents (sitter_id, kind, storage_path, file_name, mime, size_bytes, expires_on, status)
    values (v_s::uuid, 'insurance', v_s || '/a.pdf', 'rc.pdf', 'application/pdf', 1000, current_date + 300, 'validated') returning id into v_ins;
  insert into public.sitter_documents (sitter_id, kind, storage_path, file_name, mime, size_bytes, expires_on)
    values (v_s::uuid, 'qualification', v_s || '/b.pdf', 'acaced.pdf', 'application/pdf', 1000, current_date + 200) returning id into v_qual;
  assert (select status from public.sitter_documents where id = v_ins) = 'pending', 'a member never validates';
  -- The member cannot write the date of the badge.
  update public.sitter_profiles set documents_verified_until = current_date + 999 where id = v_s::uuid;
  assert (select documents_verified_until from public.sitter_profiles where id = v_s::uuid) is null, 'server field';
  reset role;

  -- Nobody else reads the documents.
  perform pg_temp.act('00000000-0000-0000-0000-00000000e802'); set local role authenticated;
  assert (select count(*) from public.sitter_documents) = 0, 'an Owner reads no document';
  begin perform public.admin_documents('pending'); assert false, 'member';
  exception when raise_exception then assert sqlerrm = 'ADMIN_REQUIRED', sqlerrm; end;
  reset role;

  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  v_list := public.admin_documents('pending');
  assert jsonb_array_length(v_list) = 2, 'two to review';
  begin perform public.admin_review_document(v_qual, false, ''); assert false, 'reason needed';
  exception when raise_exception then assert sqlerrm = 'REASON_REQUIRED', sqlerrm; end;
  perform public.admin_review_document(v_ins, true);
  reset role;
  assert (select documents_verified_until from public.sitter_profiles where id = v_s::uuid) is null, 'one document is not enough';
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  perform public.admin_review_document(v_qual, true);
  reset role;
  assert (select documents_verified_until from public.sitter_profiles where id = v_s::uuid) = current_date + 200, 'until the first end';

  -- A renewal waiting for review keeps the badge; validated, it replaces the old one.
  perform pg_temp.act(v_s); set local role authenticated;
  insert into public.sitter_documents (sitter_id, kind, storage_path, file_name, mime, size_bytes, expires_on)
    values (v_s::uuid, 'qualification', v_s || '/c.pdf', 'acaced-2.pdf', 'application/pdf', 1000, current_date + 700) returning id into v_new;
  reset role;
  assert (select documents_verified_until from public.sitter_profiles where id = v_s::uuid) = current_date + 200, 'badge kept';
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  perform public.admin_review_document(v_new, true);
  reset role;
  assert (select replaced_at from public.sitter_documents where id = v_qual) is not null, 'old one replaced';
  assert (select documents_verified_until from public.sitter_profiles where id = v_s::uuid) = current_date + 300, 'new end';
  assert exists (select 1 from public.documents_to_purge(50) p where p.id = v_qual), 'replaced file purged';
  assert not exists (select 1 from public.documents_to_purge(50) p where p.id = v_new), 'valid file kept';

  -- Back to « particulier »: dropped, badge gone, files purged.
  update public.sitter_profiles set sitter_status = 'individual' where id = v_s::uuid;
  assert (select documents_verified_until from public.sitter_profiles where id = v_s::uuid) is null, 'badge gone';
  assert (select count(*) from public.documents_to_purge(50)) = 3, 'all purged';
  assert public.documents_purged(array(select p.id from public.documents_to_purge(50) p)) = 3, 'rows deleted';
  -- Account closed: documents dropped at once.
  update public.sitter_profiles set sitter_status = 'professional' where id = v_s::uuid;
  insert into public.sitter_documents (sitter_id, kind, storage_path, file_name, mime, size_bytes, expires_on)
    values (v_s::uuid, 'insurance', v_s || '/d.pdf', 'rc.pdf', 'application/pdf', 1000, current_date + 300) returning id into v_new;
  update public.profiles set deleted_at = now() where id = v_s::uuid;
  assert (select purge_now from public.sitter_documents where id = v_new), 'closed account drops its documents';
  raise notice 'pro documents: professionals only, admin review with a reason, badge with both, renewal, purge';
end $$;
rollback;
