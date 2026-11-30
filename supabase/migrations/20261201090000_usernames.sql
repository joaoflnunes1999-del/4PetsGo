-- Usernames (founder decision 01/12/2026): every member gets one when the account is created, e.g. "Julie41":
-- the first name (no accents or symbols, capitalised) followed by two digits. It is unique across members,
-- whatever the case ("julie41" and "Julie41" are the same name), and it never changes.

alter table public.profiles add column handle text;

-- Server-made names only: letters and digits, 3 to 24 characters.
alter table public.profiles
  add constraint profiles_handle_format check (handle ~ '^[A-Za-z0-9]{3,24}$');

create unique index profiles_handle_unique on public.profiles (lower(handle));

-- "Zoé-Anne" → "Zoeanne" (at most 20 characters; "Membre" when nothing is left).
create or replace function private.handle_base(p_first_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(nullif(upper(left(s, 1)) || substr(s, 2), ''), 'Membre')
  from (
    select left(regexp_replace(
      translate(lower(coalesce(p_first_name, '')), 'àáâäãåçèéêëìíîïñòóôöõøùúûüýÿ', 'aaaaaaceeeeiiiinoooooouuuuyy'),
      '[^a-z0-9]', '', 'g'), 20) as s
  ) x;
$$;

-- A free username for this first name: two random digits, then three, then four if the name is very common.
create or replace function private.new_handle(p_first_name text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_base text := private.handle_base(p_first_name);
  v_candidate text;
  v_digits int;
begin
  -- Members with the same first name sign up one at a time, so two of them never draw the same free name.
  perform pg_advisory_xact_lock(hashtext('handle:' || lower(v_base)));
  for v_attempt in 1..200 loop
    v_digits := case when v_attempt <= 60 then 2 when v_attempt <= 140 then 3 else 4 end;
    v_candidate := v_base || (power(10, v_digits - 1)::int + floor(random() * 9 * power(10, v_digits - 1))::int)::text;
    if not exists (select 1 from public.profiles where lower(handle) = lower(v_candidate)) then
      return v_candidate;
    end if;
  end loop;
  raise exception 'HANDLE_EXHAUSTED';
end;
$$;

-- Given at sign-up by the server (a value sent by the app is ignored), then frozen.
create or replace function private.assign_profile_handle()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not (private.is_server() and new.handle is not null) then
      new.handle := private.new_handle(new.first_name);
    end if;
  elsif old.handle is not null and new.handle is distinct from old.handle then
    raise exception 'HANDLE_IMMUTABLE';
  end if;
  return new;
end;
$$;

create trigger profiles_assign_handle
  before insert or update on public.profiles
  for each row execute function private.assign_profile_handle();

-- Profiles created before this migration (none in production yet) get theirs now.
update public.profiles set handle = private.new_handle(first_name) where handle is null;
alter table public.profiles alter column handle set not null;
