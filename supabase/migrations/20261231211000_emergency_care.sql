-- Accident, escape or vet emergency (legal review, block B7, mock-up approved by the founder on 31/12/2026):
--  * The care sheet the Owner signs gains an emergency contact (name, phone), the usual vet (name, phone, address,
--    already there) and the authorisation of urgent care when the Owner cannot be reached, up to an amount the Owner
--    chooses (0 = always reach me first). All of it is part of the signed copy; any change asks for a new signature.
--  * During a confirmed or running mission, `mission_emergency_info` gives each party the other's phone (personal
--    details, read by nobody else) and `log_emergency` writes each emergency action in the chat (a trace for both).
-- Vet costs stay the Owner's (⚠️ wording of the Conditions to write with a lawyer); 4PetsGo advances nothing.

alter table public.pet_care
  add column emergency_name text check (char_length(emergency_name) <= 100),
  add column emergency_phone text check (char_length(emergency_phone) <= 30),
  add column emergency_care_limit_cents integer check (emergency_care_limit_cents between 0 and 1000000);

drop trigger a00_sanitize on public.pet_care;
create trigger a00_sanitize before insert or update on public.pet_care
  for each row execute function private.sanitize_row(
    'vet_name:line', 'vet_phone:line', 'vet_address:multi', 'microchip:line', 'medications:json',
    'allergies:multi', 'health_conditions:multi', 'special_care:multi', 'emergency_name:line', 'emergency_phone:line');

-- Any change of what is signed undoes the signature (the vet and the emergency part included now).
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
  if tg_op = 'UPDATE' and (new.medications, new.allergies, new.health_conditions, new.special_care, new.vet_name,
                           new.vet_phone, new.vet_address, new.emergency_name, new.emergency_phone,
                           new.emergency_care_limit_cents)
     is distinct from (old.medications, old.allergies, old.health_conditions, old.special_care, old.vet_name,
                       old.vet_phone, old.vet_address, old.emergency_name, old.emergency_phone,
                       old.emergency_care_limit_cents) then
    new.signed_at := null;
    new.signature_id := null;
  end if;
  return new;
end $$;

create or replace function private.care_snapshot(p_pet public.pets, p_care public.pet_care)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'pet', jsonb_build_object('id', p_pet.id, 'name', p_pet.name, 'species', p_pet.species),
    'medications', coalesce(p_care.medications, '[]'),
    'allergies', p_care.allergies,
    'health_conditions', p_care.health_conditions,
    'special_care', p_care.special_care,
    'vet_name', p_care.vet_name,
    'vet_phone', p_care.vet_phone,
    'vet_address', p_care.vet_address,
    'emergency_name', p_care.emergency_name,
    'emergency_phone', p_care.emergency_phone,
    'emergency_care_limit_cents', p_care.emergency_care_limit_cents,
    'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'path', f.storage_path, 'name', f.file_name,
                                                            'mime', f.mime, 'size', f.size_bytes) order by f.created_at)
                       from public.pet_care_files f where f.pet_id = p_pet.id), '[]'));
$$;
revoke execute on function private.care_snapshot(public.pets, public.pet_care) from anon, public, authenticated;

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
  v_snapshot := private.care_snapshot(v_pet, v_care);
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
    (select private.care_snapshot(p, c) || jsonb_build_object('signed_at', null)
     from public.pets p join public.pet_care c on c.pet_id = p.id where p.id = p_pet_id),
    (select jsonb_build_object('pet', jsonb_build_object('id', p.id, 'name', p.name, 'species', p.species),
                               'medications', '[]'::jsonb, 'files', '[]'::jsonb, 'signed_at', null)
     from public.pets p where p.id = p_pet_id));
$$;
revoke execute on function private.care_sheet_for(uuid) from anon, public, authenticated;

-- The other party's phone, only while the mission is confirmed or running (like the address).
create or replace function public.mission_emergency_info(p_mission_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_uid uuid := (select auth.uid());
  v_other uuid;
begin
  select * into v_m from public.missions where id = p_mission_id;
  if not found or v_uid is null or v_uid not in (v_m.owner_id, v_m.sitter_id) then raise exception 'FORBIDDEN'; end if;
  if v_m.status not in ('confirmed', 'in_progress') then raise exception 'MISSION_NOT_CONFIRMED'; end if;
  v_other := case when v_uid = v_m.owner_id then v_m.sitter_id else v_m.owner_id end;
  return jsonb_build_object(
    'other_phone', (select d.phone from public.personal_details d where d.id = v_other),
    'currency', (select r.currency from public.booking_requests r where r.id = v_m.request_id));
end;
$$;
revoke execute on function public.mission_emergency_info(uuid) from anon, public;
grant execute on function public.mission_emergency_info(uuid) to authenticated;

-- Each emergency action is written in the chat: « Urgence · appel au propriétaire à 14 h 05 ».
create or replace function public.log_emergency(p_mission_id uuid, p_action text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_uid uuid := (select auth.uid());
begin
  select * into v_m from public.missions where id = p_mission_id;
  if not found or v_uid is null or v_uid not in (v_m.owner_id, v_m.sitter_id) then raise exception 'FORBIDDEN'; end if;
  if v_m.status not in ('confirmed', 'in_progress') then raise exception 'MISSION_NOT_CONFIRMED'; end if;
  if p_action not in ('call_owner', 'call_sitter', 'call_contact', 'call_vet', 'find_vet') then raise exception 'INVALID_ACTION'; end if;
  perform private.hit_member('emergency');
  insert into public.mission_events (mission_id, kind, actor_id, payload)
  values (p_mission_id, 'emergency', v_uid,
          jsonb_build_object('action', p_action, 'by', case when v_uid = v_m.owner_id then 'owner' else 'sitter' end));
end;
$$;
revoke execute on function public.log_emergency(uuid, text) from anon, public;
grant execute on function public.log_emergency(uuid, text) to authenticated;

insert into private.rate_limit_rules (bucket, max_hits, window_seconds)
values ('emergency', 30, 3600)
on conflict do nothing;
