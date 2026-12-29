-- Charte du Pet Sitter 4PetsGo (founder's decision of 29/12/2026): every Pet Sitter accepts the current version of the
-- charter, at sign-up or, for those already registered, at their next visit. The app sends the version it showed;
-- the server alone dates the acceptance and refuses any other version than the current one.
alter table public.sitter_profiles
  add column if not exists charter_version smallint,
  add column if not exists charter_accepted_at timestamptz;

create or replace function private.current_charter_version() returns smallint
  language sql immutable set search_path = '' as $$ select 1::smallint $$;

create or replace function private.stamp_sitter_charter() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.charter_version is not distinct from old.charter_version then
    new.charter_accepted_at := old.charter_accepted_at;
    return new;
  end if;
  if new.charter_version is null then
    if tg_op = 'UPDATE' and old.charter_version is not null then
      raise exception 'CHARTER_VERSION_INVALID' using errcode = 'P0001';
    end if;
    new.charter_accepted_at := null;
    return new;
  end if;
  if new.charter_version <> private.current_charter_version() then
    raise exception 'CHARTER_VERSION_INVALID' using errcode = 'P0001';
  end if;
  new.charter_accepted_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists a06_charter on public.sitter_profiles;
create trigger a06_charter before insert or update on public.sitter_profiles
  for each row execute function private.stamp_sitter_charter();
