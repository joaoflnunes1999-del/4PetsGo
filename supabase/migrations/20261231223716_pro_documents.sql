-- Professional documents (legal review, block B2, mock-up approved by the founder on 31/12/2026): a professional Pet
-- Sitter adds their civil liability insurance and their qualification (ACACED or equivalent), each with an expiry
-- date. Private files (bucket `pro-documents`, folder {uid}/): read by their Pet Sitter and by the admin (second factor)
-- only, never by Owners. The admin validates or refuses with a reason. The « Professionnel vérifié » badge needs the
-- business verified AND both documents validated and still valid (`sitter_profiles.documents_verified_until`,
-- server only). Files are erased 3 months after their end of validity, once replaced by a validated one, 30 days after a refusal, and at
-- the latest within the hour of an account closure (purge-stories, `documents_to_purge`).

create table public.sitter_documents (
  id uuid primary key default gen_random_uuid(),
  sitter_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('insurance', 'qualification')),
  storage_path text not null check (char_length(storage_path) <= 300),
  file_name text not null check (char_length(file_name) between 1 and 200),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf')),
  size_bytes integer not null check (size_bytes between 1 and 10485760),
  expires_on date not null,
  status text not null default 'pending' check (status in ('pending', 'validated', 'refused')),
  refusal_reason text check (char_length(refusal_reason) <= 300),
  reviewed_at timestamptz,
  replaced_at timestamptz,
  purge_now boolean not null default false,
  created_at timestamptz not null default now()
);
create index sitter_documents_sitter_idx on public.sitter_documents (sitter_id, kind, created_at desc);

alter table public.sitter_profiles add column documents_verified_until date;

alter table public.sitter_documents enable row level security;
create policy sitter_documents_read_own on public.sitter_documents for select to authenticated
  using (sitter_id = (select auth.uid()));
create policy sitter_documents_insert_own on public.sitter_documents for insert to authenticated
  with check (sitter_id = (select auth.uid()));
grant select, insert on public.sitter_documents to authenticated;

insert into private.rate_limit_rules (bucket, max_hits, window_seconds) values ('pro_document', 20, 86400)
on conflict (bucket) do nothing;
create trigger a01_rate_limit before insert on public.sitter_documents
  for each row execute function private.limit_member_inserts('pro_document');

-- A member's insert: a waiting document of a professional, in their own folder, valid today or later.
create or replace function private.sitter_document_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_server() then return new; end if;
  if not exists (select 1 from public.sitter_profiles s where s.id = new.sitter_id and s.sitter_status = 'professional') then
    raise exception 'PROFESSIONAL_ONLY';
  end if;
  if split_part(new.storage_path, '/', 1) <> new.sitter_id::text or not private.is_safe_path(new.storage_path) then
    raise exception 'INVALID_PATH';
  end if;
  if new.expires_on < current_date then raise exception 'DOCUMENT_EXPIRED'; end if;
  if new.expires_on > current_date + interval '10 years' then raise exception 'INVALID_DATE'; end if;
  new.file_name := private.clean_text(new.file_name);
  if coalesce(new.file_name, '') = '' then raise exception 'INVALID_NAME'; end if;
  new.status := 'pending';
  new.refusal_reason := null;
  new.reviewed_at := null;
  new.replaced_at := null;
  new.purge_now := false;
  new.created_at := now();
  return new;
end $$;
create trigger a05_insert before insert on public.sitter_documents
  for each row execute function private.sitter_document_insert();

-- A validated document replaces the older ones of its kind (their files go at the next purge): the badge stays
-- while a renewal waits for review.
create or replace function private.sitter_document_replaces()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.sitter_documents set replaced_at = now()
  where sitter_id = new.sitter_id and kind = new.kind and id <> new.id and replaced_at is null
    and created_at <= new.created_at;
  return new;
end $$;
create trigger z10_replaces after update of status on public.sitter_documents
  for each row when (new.status = 'validated' and old.status <> 'validated')
  execute function private.sitter_document_replaces();

-- Until when both documents are validated and valid (null otherwise).
create or replace function private.refresh_documents_verified(p_sitter uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_until date;
begin
  select min(d.expires_on) into v_until
  from public.sitter_documents d
  where d.sitter_id = p_sitter and d.status = 'validated' and d.replaced_at is null and not d.purge_now
    and d.expires_on >= current_date;
  if (select count(distinct d.kind) from public.sitter_documents d
      where d.sitter_id = p_sitter and d.status = 'validated' and d.replaced_at is null and not d.purge_now
        and d.expires_on >= current_date) < 2 then
    v_until := null;
  end if;
  perform set_config('app.server_write', 'on', true);
  update public.sitter_profiles set documents_verified_until = v_until
  where id = p_sitter and documents_verified_until is distinct from v_until;
  perform set_config('app.server_write', 'off', true);
end $$;
revoke execute on function private.refresh_documents_verified(uuid) from anon, public, authenticated;

create or replace function private.sitter_documents_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_documents_verified(coalesce(new.sitter_id, old.sitter_id));
  return null;
end $$;
create trigger z20_verified after insert or update or delete on public.sitter_documents
  for each row execute function private.sitter_documents_changed();

-- documents_verified_until is the server's.
create or replace function private.protect_sitter_server_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_server() or current_setting('app.server_write', true) = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.paw_points := 0;
    new.completed_missions := 0;
    new.rating := null;
    new.review_count := 0;
    new.identity_verified := false;
    new.pro_until := null;
    new.business_verified_at := null;
    new.documents_verified_until := null;
  else
    new.paw_points := old.paw_points;
    new.completed_missions := old.completed_missions;
    new.rating := old.rating;
    new.review_count := old.review_count;
    new.identity_verified := old.identity_verified;
    new.pro_until := old.pro_until;
    new.business_verified_at := old.business_verified_at;
    new.documents_verified_until := old.documents_verified_until;
  end if;
  return new;
end;
$$;

-- Back to « particulier », or the account closed: the documents go (files within the hour).
create or replace function private.sitter_documents_drop()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.sitter_documents set purge_now = true where sitter_id = new.id and not purge_now;
  return new;
end $$;
create trigger z15_documents_individual after update of sitter_status on public.sitter_profiles
  for each row when (new.sitter_status = 'individual' and old.sitter_status = 'professional')
  execute function private.sitter_documents_drop();
create trigger z15_documents_closed after update of deleted_at on public.profiles
  for each row when (new.deleted_at is not null and old.deleted_at is null)
  execute function private.sitter_documents_drop();

-- Storage: own folder; the admin (second factor) reads.
create or replace function private.admin_reads()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.is_admin((select auth.uid())), false) and private.session_aal() = 'aal2';
$$;
revoke all on function private.admin_reads() from public, anon;
grant execute on function private.admin_reads() to authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pro-documents', 'pro-documents', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do nothing;
create policy pro_documents_objects_read on storage.objects for select to authenticated
  using (bucket_id = 'pro-documents' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select private.admin_reads())));
create policy pro_documents_objects_write on storage.objects for insert to authenticated
  with check (bucket_id = 'pro-documents' and (storage.foldername(name))[1] = (select auth.uid())::text
              and exists (select 1 from public.sitter_profiles s where s.id = (select auth.uid()) and s.sitter_status = 'professional')
              and private.storage_quota_ok('pro-documents', 10, 20));
-- Own folder: removed by the app right after an account closure (the hourly purge catches what is left).
create policy pro_documents_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'pro-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Admin: documents to review (waiting first), and the decision.
create or replace function public.admin_documents(p_status text default 'pending')
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.admin_guard();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', d.id, 'sitter_id', d.sitter_id, 'handle', p.handle, 'kind', d.kind, 'path', d.storage_path,
      'file_name', d.file_name, 'mime', d.mime, 'expires_on', d.expires_on, 'status', d.status,
      'refusal_reason', d.refusal_reason, 'created_at', d.created_at,
      'business_verified', s.business_verified_at is not null) order by d.created_at)
    from public.sitter_documents d
    join public.profiles p on p.id = d.sitter_id
    join public.sitter_profiles s on s.id = d.sitter_id
    where d.replaced_at is null and not d.purge_now and (p_status is null or d.status = p_status)), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_documents(text) from public, anon;
grant execute on function public.admin_documents(text) to authenticated;

create or replace function public.admin_review_document(p_id uuid, p_validate boolean, p_reason text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare v_reason text := nullif(private.clean_text(p_reason), '');
begin
  perform private.admin_guard();
  if not p_validate and v_reason is null then raise exception 'REASON_REQUIRED'; end if;
  update public.sitter_documents
  set status = case when p_validate then 'validated' else 'refused' end,
      refusal_reason = case when p_validate then null else left(v_reason, 300) end,
      reviewed_at = now()
  where id = p_id and replaced_at is null and not purge_now and status = 'pending';
  if not found then raise exception 'NOT_FOUND'; end if;
end;
$$;
revoke all on function public.admin_review_document(uuid, boolean, text) from public, anon;
grant execute on function public.admin_review_document(uuid, boolean, text) to authenticated;

-- Purge (service role, called by purge-stories every hour): expired for 3 months, replaced, refused for 30 days,
-- or dropped (back to individual, account closed).
create or replace function public.documents_to_purge(p_limit integer default 200)
returns table (id uuid, storage_path text)
language sql
volatile
security definer
set search_path = ''
as $$
  select d.id, d.storage_path from public.sitter_documents d
  where d.purge_now
     or d.replaced_at is not null
     or d.expires_on < current_date - interval '3 months'
     or (d.status = 'refused' and d.reviewed_at < now() - interval '30 days')
  order by d.created_at
  limit least(greatest(p_limit, 1), 500);
$$;
revoke all on function public.documents_to_purge(integer) from public, anon, authenticated;
grant execute on function public.documents_to_purge(integer) to service_role;

create or replace function public.documents_purged(p_ids uuid[])
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare v_n integer;
begin
  delete from public.sitter_documents where id = any (p_ids);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.documents_purged(uuid[]) from public, anon, authenticated;
grant execute on function public.documents_purged(uuid[]) to service_role;

-- A document that expires removes the badge the next day, without anyone writing.
create or replace function private.refresh_expired_documents()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v uuid;
begin
  for v in select s.id from public.sitter_profiles s where s.documents_verified_until < current_date loop
    perform private.refresh_documents_verified(v);
  end loop;
end $$;
revoke execute on function private.refresh_expired_documents() from anon, public, authenticated;
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('documents-expired', '7 1 * * *', 'select private.refresh_expired_documents()');
  end if;
end $$;
