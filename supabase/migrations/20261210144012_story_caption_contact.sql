-- The description of a story or showcase photo (founder's request of 10/12/2026: a description instead of a comment):
-- like the comments, never an e-mail address or a phone number (`private.has_contact`).
create or replace function private.check_showcase_caption()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.caption is not null and private.has_contact(new.caption) then
    raise exception 'CAPTION_CONTACT_NOT_ALLOWED';
  end if;
  return new;
end $$;
create trigger a05_caption before insert or update of caption on public.sitter_showcase_photos
  for each row execute function private.check_showcase_caption();
