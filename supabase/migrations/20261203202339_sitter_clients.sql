-- « Mes clients » (4PetsGo Pro, founder's decision of 03/12/2026): a Pro Pet Sitter keeps private notes about each
-- Owner they have worked with, and can invite them to book again (through the app, never outside it).

-- Private notes: only their author reads them; writing needs Pro and a mission with that Owner.
create table public.sitter_client_notes (
  sitter_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  note text not null default '' check (char_length(note) <= 1000),
  updated_at timestamptz not null default now(),
  primary key (sitter_id, owner_id)
);
alter table public.sitter_client_notes enable row level security;

create or replace function private.worked_together(p_sitter uuid, p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.missions m where m.sitter_id = p_sitter and m.owner_id = p_owner);
$$;
revoke all on function private.worked_together(uuid, uuid) from public, anon;
-- Called by the RLS policies below as the member (private schema: not exposed by the API).
grant execute on function private.worked_together(uuid, uuid) to authenticated;

create policy client_notes_read on public.sitter_client_notes for select to authenticated
  using (sitter_id = (select auth.uid()));
create policy client_notes_insert on public.sitter_client_notes for insert to authenticated
  with check (sitter_id = (select auth.uid()) and private.is_pro((select auth.uid())) and private.worked_together(sitter_id, owner_id));
create policy client_notes_update on public.sitter_client_notes for update to authenticated
  using (sitter_id = (select auth.uid()))
  with check (sitter_id = (select auth.uid()) and private.is_pro((select auth.uid())) and private.worked_together(sitter_id, owner_id));
create policy client_notes_delete on public.sitter_client_notes for delete to authenticated
  using (sitter_id = (select auth.uid()));
grant select, insert, update, delete on public.sitter_client_notes to authenticated;

create trigger a00_sanitize before insert or update on public.sitter_client_notes
  for each row execute function private.sanitize_row('note:multi');

create or replace function private.touch_client_note()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger a10_touch before insert or update on public.sitter_client_notes
  for each row execute function private.touch_client_note();

-- Invitations to book again: written only by invite_client (Pro, a completed mission together, once per 30 days
-- per Owner); the Owner reads theirs (my_client_invites) and opens the Pet Sitter's profile to send a request.
create table public.client_invites (
  id uuid primary key default gen_random_uuid(),
  sitter_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index client_invites_owner_idx on public.client_invites (owner_id, created_at desc);
create index client_invites_pair_idx on public.client_invites (sitter_id, owner_id, created_at desc);
alter table public.client_invites enable row level security;
create policy client_invites_read on public.client_invites for select to authenticated
  using (sitter_id = (select auth.uid()) or owner_id = (select auth.uid()));
grant select on public.client_invites to authenticated;

create or replace function public.invite_client(p_owner uuid)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_at timestamptz;
begin
  if v_me is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not private.is_pro(v_me) then raise exception 'PRO_REQUIRED'; end if;
  if not exists (select 1 from public.missions m where m.sitter_id = v_me and m.owner_id = p_owner and m.status = 'completed') then
    raise exception 'NOT_A_CLIENT';
  end if;
  if exists (select 1 from public.profiles p where p.id = p_owner and p.deleted_at is not null) then raise exception 'NOT_A_CLIENT'; end if;
  if exists (select 1 from public.client_invites i where i.sitter_id = v_me and i.owner_id = p_owner and i.created_at > now() - interval '30 days') then
    raise exception 'INVITE_TOO_SOON';
  end if;
  insert into public.client_invites (sitter_id, owner_id) values (v_me, p_owner) returning created_at into v_at;
  return v_at;
end;
$$;
revoke all on function public.invite_client(uuid) from public, anon;
grant execute on function public.invite_client(uuid) to authenticated;

-- The Owner's invitations of the last 30 days, with the Pet Sitter's username.
create or replace function public.my_client_invites()
returns table (id uuid, sitter_id uuid, handle text, created_at timestamptz)
language sql
volatile
security definer
set search_path = ''
as $$
  select i.id, i.sitter_id, p.handle, i.created_at
  from public.client_invites i join public.profiles p on p.id = i.sitter_id
  where i.owner_id = (select auth.uid()) and i.created_at > now() - interval '30 days' and p.deleted_at is null
  order by i.created_at desc
  limit 20;
$$;
revoke all on function public.my_client_invites() from public, anon;
grant execute on function public.my_client_invites() to authenticated;

-- A closed account leaves no notes or invitations behind (founder's rules for closing an account).
create or replace function private.forget_client_data()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    delete from public.sitter_client_notes where sitter_id = new.id or owner_id = new.id;
    delete from public.client_invites where sitter_id = new.id or owner_id = new.id;
  end if;
  return new;
end;
$$;
create trigger z30_forget_client_data after update of deleted_at on public.profiles
  for each row execute function private.forget_client_data();
