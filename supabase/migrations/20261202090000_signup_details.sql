-- Sign-up details (founder's request, 01/12/2026, Pet Sitter profile first):
-- 1. The username suggested at sign-up can be changed before the account is created, if it is free.
-- 2. Private personal details: last name, birth date, main phone — only the member themself can read them.

-- Free means: valid format and not used by anyone, whatever the case. Callable before the profile exists.
create or replace function public.handle_available(p_handle text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_handle ~ '^[A-Za-z][A-Za-z0-9]{2,23}$'
    and not exists (select 1 from public.profiles where lower(handle) = lower(p_handle));
$$;

revoke all on function public.handle_available(text) from public;
grant execute on function public.handle_available(text) to anon, authenticated;

-- The name chosen at sign-up is kept when free; a taken or malformed one is refused (the app shows it);
-- without one, the server suggests "Firstname" + digits as before. It still never changes afterwards.
create or replace function private.assign_profile_handle()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.handle is null or new.handle = '' then
      new.handle := private.new_handle(new.first_name);
    elsif new.handle !~ '^[A-Za-z][A-Za-z0-9]{2,23}$' then
      raise exception 'HANDLE_INVALID';
    else
      perform pg_advisory_xact_lock(hashtext('handle:' || lower(new.handle)));
      if exists (select 1 from public.profiles where lower(handle) = lower(new.handle)) then
        raise exception 'HANDLE_TAKEN';
      end if;
    end if;
  elsif old.handle is not null and new.handle is distinct from old.handle then
    raise exception 'HANDLE_IMMUTABLE';
  end if;
  return new;
end;
$$;

-- Private personal details, one row per member, never public (profiles stays readable by members).
create table public.personal_details (
  id uuid primary key references public.profiles (id) on delete cascade,
  last_name text not null check (char_length(btrim(last_name)) between 1 and 80),
  birth_date date not null check (birth_date > date '1900-01-01'),
  phone text not null check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  created_at timestamptz not null default now()
);

alter table public.personal_details enable row level security;

create policy personal_details_read_self on public.personal_details for select to authenticated using (id = (select auth.uid()));
create policy personal_details_insert_self on public.personal_details for insert to authenticated with check (id = (select auth.uid()));
create policy personal_details_update_self on public.personal_details for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select, insert, update on public.personal_details to authenticated;

-- Pet Sitters must be adults: checked against the birth date at sign-up (and on any change).
create or replace function private.check_sitter_age()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.profiles p where p.id = new.id and p.role = 'sitter')
     and new.birth_date > (current_date - interval '18 years')::date then
    raise exception 'SITTER_TOO_YOUNG';
  end if;
  return new;
end;
$$;

create trigger personal_details_sitter_age
  before insert or update on public.personal_details
  for each row execute function private.check_sitter_age();
