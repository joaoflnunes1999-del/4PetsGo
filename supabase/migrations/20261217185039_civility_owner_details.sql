-- Civility and the Owner's private details (founder's requests of 17/12/2026).
-- Both sign-ups now ask, on their first slide, for the civility (Madame, Monsieur, or rather not say), the first
-- name, the last name and the username. The last name and the civility are private, like the Pet Sitter's birth
-- date and phone: they live in personal_details (read and written by the member only). An Owner has no birth date
-- or phone, so those two become optional, except for a Pet Sitter.

alter table public.personal_details
  add column civility text check (civility in ('mrs', 'mr', 'unsaid')),
  alter column birth_date drop not null,
  alter column phone drop not null;

-- A Pet Sitter must still give a birth date (adult) and a phone.
create or replace function private.check_sitter_age()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from public.profiles p where p.id = new.id and p.role = 'sitter') then
    if new.birth_date is null or new.phone is null then
      raise exception 'SITTER_DETAILS_REQUIRED';
    end if;
    if new.birth_date > (current_date - interval '18 years')::date then
      raise exception 'SITTER_TOO_YOUNG';
    end if;
  end if;
  return new;
end;
$$;
