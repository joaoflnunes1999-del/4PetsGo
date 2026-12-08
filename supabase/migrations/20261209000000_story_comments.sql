-- 4PetsGo — comments on the stories of the Pet Sitters Pro (founder's requests of 08/12/2026, mock-up approved the same
-- day): public to every member who can see the story, written only on a live story, 500 characters at most, by Pet
-- Sitters and by Owner Club members only (`CLUB_REQUIRED`). No e-mail address and no phone number (`CONTACT_NOT_ALLOWED`,
-- `private.has_contact`, the same rules as the app's `features/moderation/contact.ts`). The Pet Sitter deletes any
-- comment of their story, each member their own. They go with the story (cascade at the purge) and with a closed account.

-- Contact details in a text: an e-mail (also written « nom arobase gmail point com », « (at) », « [dot] »…, or a mail
-- provider's name) or a phone number (9 digits or more, spaces, dots, dashes and brackets between them ignored; dates
-- and prices have fewer).
create or replace function private.has_contact(p text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  t text := lower(coalesce(p, ''));
  m text[];
begin
  if t ~ '@[[:space:]]*[a-z0-9-]+[[:space:]]*\.[[:space:]]*(com|fr|ch|net|org|pt|be|de|it|es|nl|eu|io|me|info|co|uk|lu|li|at|br)\M' then return true; end if;
  if t ~ '[a-z0-9._%+-]+[[:space:]]*(@|\(at\)|\[at\]|\mat\M|\marobase\M|\marroba\M)[[:space:]]*[a-z0-9-]+[[:space:]]*(\.|\(dot\)|\[dot\]|\mdot\M|\mpoint\M|\mponto\M|\mpunto\M|\mpunkt\M)[[:space:]]*(com|fr|ch|net|org|pt|be|de|it|es|nl|eu|io|me|info|co|uk|lu|li|at|br)\M' then
    return true;
  end if;
  if t ~ '\m(gmail|hotmail|outlook|yahoo|icloud|protonmail|proton\.me|gmx|wanadoo|laposte|bluewin|sapo)\M' then return true; end if;
  for m in select regexp_matches(t, '\+?[0-9][0-9[:space:].()-]{7,}[0-9]', 'g') loop
    if length(regexp_replace(m[1], '[^0-9]', '', 'g')) >= 9 then return true; end if;
  end loop;
  return false;
end $$;

create table public.story_comments (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.sitter_showcase_photos (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index story_comments_photo_idx on public.story_comments (photo_id, created_at);
create index story_comments_author_idx on public.story_comments (author_id);
alter table public.story_comments enable row level security;

-- Readable by whoever can read the story itself (the RLS of `sitter_showcase_photos`: Pro, live).
create policy story_comments_read on public.story_comments for select to authenticated
  using (exists (select 1 from public.sitter_showcase_photos p where p.id = photo_id));
create policy story_comments_insert on public.story_comments for insert to authenticated
  with check (author_id = (select auth.uid())
              and exists (select 1 from public.sitter_showcase_photos p
                          where p.id = photo_id and p.kind = 'story' and p.expires_at > now()));
create policy story_comments_delete on public.story_comments for delete to authenticated
  using (author_id = (select auth.uid())
         or exists (select 1 from public.sitter_showcase_photos p where p.id = photo_id and p.sitter_id = (select auth.uid())));
grant select, insert, delete on public.story_comments to authenticated;
grant all on public.story_comments to service_role;

create trigger a00_sanitize before insert or update on public.story_comments
  for each row execute function private.sanitize_row('body:multi');

-- Who may comment, and what: Pet Sitters and Owner Club members; never an e-mail or a phone number.
create or replace function private.check_story_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles pr where pr.id = new.author_id and pr.deleted_at is null
                 and (pr.role = 'sitter' or private.is_club(pr.id))) then
    raise exception 'CLUB_REQUIRED';
  end if;
  if private.has_contact(new.body) then
    raise exception 'CONTACT_NOT_ALLOWED';
  end if;
  return new;
end $$;
create trigger a02_check before insert or update on public.story_comments
  for each row execute function private.check_story_comment();
insert into private.rate_limit_rules (bucket, max_hits, window_seconds) values ('story_comment', 60, 3600)
on conflict (bucket) do nothing;
create trigger a01_rate_limit before insert on public.story_comments
  for each row execute function private.limit_member_inserts('story_comment');

-- A closed account (`close_my_account` sets `deleted_at`) takes its comments with it.
create or replace function private.drop_closed_comments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.story_comments where author_id = new.id;
  return new;
end $$;
create trigger z30_drop_comments after update of deleted_at on public.profiles
  for each row when (new.deleted_at is not null and old.deleted_at is null)
  execute function private.drop_closed_comments();
