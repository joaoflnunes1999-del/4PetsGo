-- Contrat de garde 4PetsGo (founder's decisions of 04/12/2026): once a mission is paid, both members accept the
-- mission's contract in the app before the hand-over. 4PetsGo writes it from the mission (members, animals, dates,
-- price, care instructions); the Owner adds the hand-over time and the items handed over, each party may add their
-- civil liability insurance (optional). No phone number anywhere in it. Accepted once, then frozen.
--  * public.mission_contracts: one row per mission, read by its two parties only, written only by
--    accept_mission_contract (the Owner first, then the Pet Sitter).
--  * The hand-over (confirmed → in_progress) needs both acceptances when private.app_settings.contract_required is
--    true (CONTRACT_REQUIRED); false by default so older tests and local runs keep working, true on the project.
--  * pets.identification_number: microchip or tattoo number of the animal (optional), shown in the contract.

alter table public.pets add column identification_number text
  check (identification_number is null or identification_number ~ '^[A-Za-z0-9 .-]{1,40}$');

insert into private.app_settings (key, value) values ('contract_required', 'false') on conflict (key) do nothing;

create or replace function private.contract_required()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select (value #>> '{}')::boolean from private.app_settings where key = 'contract_required'), false);
$$;

create table public.mission_contracts (
  mission_id uuid primary key references public.missions (id) on delete cascade,
  handover_window text check (handover_window is null or handover_window ~ '^([01][0-9]|2[0-3])-([01][0-9]|2[0-4])$'),
  equipment jsonb not null default '[]' check (jsonb_typeof(equipment) = 'array' and jsonb_array_length(equipment) <= 20),
  owner_insurer text check (owner_insurer is null or char_length(owner_insurer) <= 60),
  owner_policy text check (owner_policy is null or char_length(owner_policy) <= 40),
  sitter_insurer text check (sitter_insurer is null or char_length(sitter_insurer) <= 60),
  sitter_policy text check (sitter_policy is null or char_length(sitter_policy) <= 40),
  owner_accepted_at timestamptz,
  sitter_accepted_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.mission_contracts enable row level security;
create policy mission_contracts_read on public.mission_contracts for select to authenticated
  using ((select private.is_mission_party(mission_id)));
grant select on public.mission_contracts to authenticated;

-- Items handed over: [{"name": "Panier", "qty": 1}], names cleaned like every member's text, 1–99 each.
create or replace function private.clean_equipment(p jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_out jsonb := '[]';
  v_item jsonb;
  v_name text;
  v_qty integer;
begin
  if p is null or jsonb_typeof(p) <> 'array' then return '[]'; end if;
  for v_item in select * from jsonb_array_elements(p) limit 20 loop
    v_name := left(private.clean_text(v_item ->> 'name'), 60);
    v_qty := least(greatest(coalesce((v_item ->> 'qty')::integer, 1), 1), 99);
    if v_name is not null and v_name <> '' then
      v_out := v_out || jsonb_build_array(jsonb_build_object('name', v_name, 'qty', v_qty));
    end if;
  end loop;
  return v_out;
end;
$$;

create or replace function public.accept_mission_contract(
  p_mission_id uuid,
  p_handover_window text default null,
  p_equipment jsonb default '[]',
  p_insurer text default null,
  p_policy text default null
)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_m public.missions;
  v_c public.mission_contracts;
  v_insurer text := nullif(left(private.clean_text(p_insurer), 60), '');
  v_policy text := nullif(left(private.clean_text(p_policy), 40), '');
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_m from public.missions where id = p_mission_id for update;
  if not found or v_uid not in (v_m.owner_id, v_m.sitter_id) then raise exception 'FORBIDDEN'; end if;
  if v_m.status <> 'confirmed' then raise exception 'CONTRACT_CLOSED'; end if;
  insert into public.mission_contracts (mission_id) values (p_mission_id) on conflict (mission_id) do nothing;
  select * into v_c from public.mission_contracts where mission_id = p_mission_id;

  if v_uid = v_m.owner_id then
    if v_c.owner_accepted_at is not null then raise exception 'CONTRACT_ALREADY_ACCEPTED'; end if;
    if p_handover_window is null or p_handover_window !~ '^([01][0-9]|2[0-3])-([01][0-9]|2[0-4])$' then
      raise exception 'HANDOVER_WINDOW_REQUIRED';
    end if;
    update public.mission_contracts
       set handover_window = p_handover_window, equipment = private.clean_equipment(p_equipment),
           owner_insurer = v_insurer, owner_policy = v_policy, owner_accepted_at = now()
     where mission_id = p_mission_id;
  else
    if v_c.sitter_accepted_at is not null then raise exception 'CONTRACT_ALREADY_ACCEPTED'; end if;
    -- The Pet Sitter accepts what the Owner wrote: the Owner accepts first.
    if v_c.owner_accepted_at is null then raise exception 'CONTRACT_OWNER_FIRST'; end if;
    update public.mission_contracts
       set sitter_insurer = v_insurer, sitter_policy = v_policy, sitter_accepted_at = now()
     where mission_id = p_mission_id;
  end if;
  return now();
end;
$$;
revoke all on function public.accept_mission_contract(uuid, text, jsonb, text, text) from public, anon;
grant execute on function public.accept_mission_contract(uuid, text, jsonb, text, text) to authenticated;

-- The hand-over needs the contract accepted by both (when switched on).
create or replace function private.contract_before_handover()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'confirmed' and new.status = 'in_progress' and private.contract_required() and not exists (
    select 1 from public.mission_contracts c
     where c.mission_id = new.id and c.owner_accepted_at is not null and c.sitter_accepted_at is not null
  ) then
    raise exception 'CONTRACT_REQUIRED';
  end if;
  return new;
end;
$$;
create trigger a20_contract_before_handover before update of status on public.missions
  for each row execute function private.contract_before_handover();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'mission_contracts') then
    alter publication supabase_realtime add table public.mission_contracts;
  end if;
end $$;
