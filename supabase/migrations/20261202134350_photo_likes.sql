-- 4PetsGo — likes on pet photos (founder's request of 02/12/2026): members like a photo of a pet's gallery
-- (galleries are public to signed-in members); the pet's owner is notified of who liked it and when.

create table public.photo_likes (
  photo_id uuid not null references public.pet_photos (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (photo_id, member_id)
);
create index photo_likes_member_idx on public.photo_likes (member_id);
alter table public.photo_likes enable row level security;
create policy photo_likes_read on public.photo_likes for select to authenticated using (true);
create policy photo_likes_insert_self on public.photo_likes for insert to authenticated
  with check (member_id = (select auth.uid()));
create policy photo_likes_delete_self on public.photo_likes for delete to authenticated
  using (member_id = (select auth.uid()));
grant select, insert, delete on public.photo_likes to authenticated;
grant all on public.photo_likes to service_role;

-- A member cannot flood an owner with like / unlike notifications.
insert into private.rate_limit_rules (bucket, max_hits, window_seconds) values ('photo_like', 120, 3600)
on conflict (bucket) do nothing;
create trigger a01_rate_limit before insert on public.photo_likes
  for each row execute function private.limit_member_inserts('photo_like');

-- Likes on my pets' photos by other members (newest first): who, which pet, when.
create or replace function public.photo_like_activity(p_limit integer default 50)
returns table (
  photo_id uuid, pet_id uuid, pet_name text, member_id uuid, handle text, first_name text, avatar_path text,
  created_at timestamptz
)
language sql
volatile
security definer
set search_path = ''
as $$
  select l.photo_id, ph.pet_id, pt.name, l.member_id, pr.handle, pr.first_name, pr.avatar_path, l.created_at
  from public.photo_likes l
  join public.pet_photos ph on ph.id = l.photo_id
  join public.pets pt on pt.id = ph.pet_id
  join public.profiles pr on pr.id = l.member_id
  where ph.owner_id = (select auth.uid()) and l.member_id <> (select auth.uid())
  order by l.created_at desc
  limit least(greatest(p_limit, 1), 200);
$$;
revoke execute on function public.photo_like_activity(integer) from anon, public;
grant execute on function public.photo_like_activity(integer) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.photo_likes;
  end if;
end;
$$;
