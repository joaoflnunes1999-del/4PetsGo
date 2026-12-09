-- 4PetsGo — the care sheet, filled in and signed by the Owner (founder's request of 09/12/2026, mock-ups approved):
-- a wrong dose written by the Owner must never be blamed on 4PetsGo or the Pet Sitter.
--  * Medications are explicit: name, quantity (a number), unit, route, when (`private.valid_medications`).
--  * The Owner signs the sheet (`sign_pet_care`): an attestation read to the end, then « Je signe ». The proof is kept
--    on the server (`pet_care_signatures`): date, attestation version, an exact copy of the sheet and of its vet
--    prescriptions, and its SHA-256. Any later change of the medications, allergies, health or special care, or of the
--    prescriptions, undoes the signature (`pet_care.signed_at` back to null): the sheet must be signed again.
--  * Vet prescriptions (`pet_care_files`, private bucket `care-files`): photos or PDFs, 10 MB, 5 per pet.
--  * When `private.app_settings.care_sheet_required` is true (the project once published; false locally and in the
--    older tests, like `address_required`), a request cannot include a pet whose sheet is not signed
--    (`CARE_SHEET_UNSIGNED`).
--  * The Pet Sitter of a confirmed mission reads the signed sheets (`mission_care_sheets`), whatever the date, and
--    says so (`mark_care_read`: `missions.care_read_at`, event `care_read` seen by the Owner in the chat).
--    `my_unread_care_missions`: their confirmed missions whose sheets hold something to see and are not read yet.

-- 1. Explicit medications.
create or replace function private.valid_medications(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p) = 'array'
    and jsonb_array_length(p) <= 20
    and not exists (
      select 1 from jsonb_array_elements(p) m
      where jsonb_typeof(m) <> 'object'
         or char_length(coalesce(m ->> 'name', '')) not between 1 and 100
         or jsonb_typeof(m -> 'quantity') <> 'number'
         or (m ->> 'quantity')::numeric <= 0 or (m ->> 'quantity')::numeric > 10000
         or coalesce(m ->> 'unit', '') not in ('mg', 'ml', 'ui', 'tablet', 'drop')
         or coalesce(m ->> 'route', '') not in ('oral', 'injection', 'skin', 'other')
         or char_length(coalesce(m ->> 'schedule', '')) not between 1 and 200
    );
$$;

alter table public.pet_care
  add constraint pet_care_medications_valid check (private.valid_medications(medications)),
  add column signed_at timestamptz,
  add column signature_id uuid;

-- 2. The proof.
create table public.pet_care_signatures (
  id uuid primary key default gen_random_uuid(),
  -- Kept when the pet is deleted: the proof outlives it (⚠️ retention to validate with a lawyer).
  pet_id uuid references public.pets (id) on delete set null,
  owner_id uuid not null references public.profiles (id),
  signed_at timestamptz not null default now(),
  attestation_version text not null check (char_length(attestation_version) between 1 and 40),
  snapshot jsonb not null,
  snapshot_sha256 text not null
);
create index pet_care_signatures_pet_idx on public.pet_care_signatures (pet_id, signed_at desc);
alter table public.pet_care_signatures enable row level security;
create policy pet_care_signatures_read_own on public.pet_care_signatures for select to authenticated
  using (owner_id = (select auth.uid()));
grant select on public.pet_care_signatures to authenticated;
grant all on public.pet_care_signatures to service_role;

-- 3. Vet prescriptions.
create table public.pet_care_files (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  -- `care-files` path: {owner_id}/{pet_id}/{file_id}.{jpg|png|webp|heic|pdf}
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 120),
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf')),
  size_bytes integer not null check (size_bytes between 1 and 10485760),
  created_at timestamptz not null default now(),
  check (storage_path like owner_id::text || '/' || pet_id::text || '/%' and private.is_safe_path(storage_path))
);
create index pet_care_files_pet_idx on public.pet_care_files (pet_id, created_at);
alter table public.pet_care_files enable row level security;

-- The Pet Sitter of a confirmed or ongoing mission with this pet, whatever the date (the sheet is read as soon as
-- the mission is locked, not only the day before).
create or replace function private.sitter_mission_with_pet(p_pet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.missions m
    join public.request_pets rp on rp.request_id = m.request_id
    where rp.pet_id = p_pet_id
      and m.sitter_id = (select auth.uid())
      and m.status in ('confirmed', 'in_progress')
  );
$$;
revoke execute on function private.sitter_mission_with_pet(uuid) from anon, public;
grant execute on function private.sitter_mission_with_pet(uuid) to authenticated;

create policy pet_care_files_read on public.pet_care_files for select to authenticated
  using (owner_id = (select auth.uid()) or (select private.sitter_mission_with_pet(pet_id)));
create policy pet_care_files_insert_own on public.pet_care_files for insert to authenticated
  with check (owner_id = (select auth.uid())
              and exists (select 1 from public.pets p where p.id = pet_id and p.owner_id = (select auth.uid())));
create policy pet_care_files_delete_own on public.pet_care_files for delete to authenticated
  using (owner_id = (select auth.uid()));
grant select, insert, delete on public.pet_care_files to authenticated;
grant all on public.pet_care_files to service_role;

create trigger a00_sanitize before insert or update on public.pet_care_files
  for each row execute function private.sanitize_row('file_name:line');

create or replace function private.care_files_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.pet_care_files where pet_id = new.pet_id) >= 5 then
    raise exception 'CARE_FILES_FULL';
  end if;
  return new;
end $$;
create trigger a02_limit before insert on public.pet_care_files
  for each row execute function private.care_files_limit();

insert into private.rate_limit_rules (bucket, max_hits, window_seconds) values ('care_file', 30, 3600), ('care_sign', 30, 3600)
on conflict (bucket) do nothing;
create trigger a01_rate_limit before insert on public.pet_care_files
  for each row execute function private.limit_member_inserts('care_file');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('care-files', 'care-files', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do nothing;

create policy care_files_objects_read on storage.objects for select to authenticated
  using (bucket_id = 'care-files' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select private.sitter_mission_with_pet(((storage.foldername(name))[2])::uuid))));
create policy care_files_objects_write on storage.objects for insert to authenticated
  with check (bucket_id = 'care-files' and (storage.foldername(name))[1] = (select auth.uid())::text
              and exists (select 1 from public.pets p where p.id::text = (storage.foldername(name))[2]
                                                       and p.owner_id = (select auth.uid()))
              and private.storage_quota_ok('care-files', 30, 100));

-- 4. Only `sign_pet_care` signs; any change of what was signed undoes the signature.
create or replace function private.pet_care_signature_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('app.care_signing', true) is distinct from 'on' then
    if tg_op = 'INSERT' then
      new.signed_at := null;
      new.signature_id := null;
    else
      new.signed_at := old.signed_at;
      new.signature_id := old.signature_id;
    end if;
  end if;
  if tg_op = 'UPDATE' and (new.medications, new.allergies, new.health_conditions, new.special_care)
     is distinct from (old.medications, old.allergies, old.health_conditions, old.special_care) then
    new.signed_at := null;
    new.signature_id := null;
  end if;
  return new;
end $$;
create trigger a05_signature before insert or update on public.pet_care
  for each row execute function private.pet_care_signature_guard();

create or replace function private.unsign_on_file_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_pet uuid := coalesce(new.pet_id, old.pet_id);
begin
  perform set_config('app.care_signing', 'on', true);
  update public.pet_care set signed_at = null, signature_id = null where pet_id = v_pet and signed_at is not null;
  perform set_config('app.care_signing', 'off', true);
  return null;
end $$;
create trigger z10_unsign after insert or delete on public.pet_care_files
  for each row execute function private.unsign_on_file_change();

-- What the Pet Sitter must look at: a medication, an allergy, a health problem, special care or a prescription.
create or replace function private.care_has_content(p_care jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_array_length(coalesce(p_care -> 'medications', '[]')) > 0
      or coalesce(p_care ->> 'allergies', '') <> ''
      or coalesce(p_care ->> 'health_conditions', '') <> ''
      or coalesce(p_care ->> 'special_care', '') <> ''
      or jsonb_array_length(coalesce(p_care -> 'files', '[]')) > 0;
$$;

create or replace function public.sign_pet_care(p_pet_id uuid, p_attestation_version text)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pet public.pets;
  v_care public.pet_care;
  v_snapshot jsonb;
  v_id uuid;
  v_now timestamptz := clock_timestamp();
begin
  select * into v_pet from public.pets where id = p_pet_id;
  if not found or v_pet.owner_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  perform private.hit_member('care_sign');
  if char_length(coalesce(p_attestation_version, '')) not between 1 and 40 then raise exception 'INVALID_ATTESTATION'; end if;
  select * into v_care from public.pet_care where pet_id = p_pet_id for update;
  if not found then raise exception 'CARE_SHEET_MISSING'; end if;
  v_snapshot := jsonb_build_object(
    'pet', jsonb_build_object('id', v_pet.id, 'name', v_pet.name, 'species', v_pet.species),
    'medications', v_care.medications,
    'allergies', v_care.allergies,
    'health_conditions', v_care.health_conditions,
    'special_care', v_care.special_care,
    'vet_name', v_care.vet_name,
    'vet_phone', v_care.vet_phone,
    'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'path', f.storage_path, 'name', f.file_name,
                                                            'mime', f.mime, 'size', f.size_bytes) order by f.created_at)
                       from public.pet_care_files f where f.pet_id = p_pet_id), '[]'));
  insert into public.pet_care_signatures (pet_id, owner_id, signed_at, attestation_version, snapshot, snapshot_sha256)
  values (p_pet_id, v_pet.owner_id, v_now, p_attestation_version, v_snapshot,
          encode(sha256(convert_to(v_snapshot::text, 'UTF8')), 'hex'))
  returning id into v_id;
  perform set_config('app.care_signing', 'on', true);
  update public.pet_care set signed_at = v_now, signature_id = v_id where pet_id = p_pet_id;
  perform set_config('app.care_signing', 'off', true);
  return v_now;
end;
$$;
revoke execute on function public.sign_pet_care(uuid, text) from anon, public;
grant execute on function public.sign_pet_care(uuid, text) to authenticated;

-- 5. Requests only with signed sheets (when the project says so).
insert into private.app_settings (key, value) values ('care_sheet_required', 'false') on conflict (key) do nothing;

create or replace function private.require_signed_care()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce((select (value #>> '{}')::boolean from private.app_settings where key = 'care_sheet_required'), false)
     and not exists (select 1 from public.pet_care c where c.pet_id = new.pet_id and c.signed_at is not null) then
    raise exception 'CARE_SHEET_UNSIGNED';
  end if;
  return new;
end $$;
create trigger a10_signed_care before insert on public.request_pets
  for each row execute function private.require_signed_care();

-- 6. The Pet Sitter reads the signed sheets and says so.
alter table public.missions add column care_read_at timestamptz;

-- The sheet the Pet Sitter of a mission sees for a pet: the last signed copy, or (a pet never signed, before the
-- rule) the current sheet, marked unsigned.
create or replace function private.care_sheet_for(p_pet_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.snapshot || jsonb_build_object('signed_at', s.signed_at)
     from public.pet_care_signatures s where s.pet_id = p_pet_id order by s.signed_at desc limit 1),
    (select jsonb_build_object(
       'pet', jsonb_build_object('id', p.id, 'name', p.name, 'species', p.species),
       'medications', coalesce(c.medications, '[]'), 'allergies', c.allergies, 'health_conditions', c.health_conditions,
       'special_care', c.special_care, 'vet_name', c.vet_name, 'vet_phone', c.vet_phone,
       'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'path', f.storage_path, 'name', f.file_name,
                                                               'mime', f.mime, 'size', f.size_bytes) order by f.created_at)
                          from public.pet_care_files f where f.pet_id = p.id), '[]'),
       'signed_at', null)
     from public.pets p left join public.pet_care c on c.pet_id = p.id where p.id = p_pet_id));
$$;
revoke execute on function private.care_sheet_for(uuid) from anon, public, authenticated;

create or replace function public.mission_care_sheets(p_mission_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare v_m public.missions;
begin
  select * into v_m from public.missions where id = p_mission_id;
  if not found or (select auth.uid()) is null or (select auth.uid()) not in (v_m.owner_id, v_m.sitter_id) then
    raise exception 'FORBIDDEN';
  end if;
  if v_m.status not in ('confirmed', 'in_progress') then raise exception 'MISSION_NOT_CONFIRMED'; end if;
  return coalesce((select jsonb_agg(private.care_sheet_for(rp.pet_id) order by rp.pet_id)
                   from public.request_pets rp where rp.request_id = v_m.request_id), '[]');
end;
$$;
revoke execute on function public.mission_care_sheets(uuid) from anon, public;
grant execute on function public.mission_care_sheets(uuid) to authenticated;

create or replace function public.mark_care_read(p_mission_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare v_m public.missions;
begin
  select * into v_m from public.missions where id = p_mission_id for update;
  if not found or v_m.sitter_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if v_m.status not in ('confirmed', 'in_progress') then raise exception 'MISSION_NOT_CONFIRMED'; end if;
  if v_m.care_read_at is not null then return; end if;
  update public.missions set care_read_at = now() where id = p_mission_id;
  perform private.log_event(p_mission_id, 'care_read', '{}');
end;
$$;
revoke execute on function public.mark_care_read(uuid) from anon, public;
grant execute on function public.mark_care_read(uuid) to authenticated;

create or replace function public.my_unread_care_missions()
returns setof uuid
language sql
volatile
security definer
set search_path = ''
as $$
  select m.id from public.missions m
  where m.sitter_id = (select auth.uid())
    and m.status in ('confirmed', 'in_progress')
    and m.care_read_at is null
    and exists (select 1 from public.request_pets rp
                where rp.request_id = m.request_id and private.care_has_content(private.care_sheet_for(rp.pet_id)));
$$;
revoke execute on function public.my_unread_care_missions() from anon, public;
grant execute on function public.my_unread_care_missions() to authenticated;
