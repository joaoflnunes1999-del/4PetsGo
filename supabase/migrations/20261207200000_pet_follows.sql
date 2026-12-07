-- 4PetsGo — Pet Sitters follow pets (founder's request of 07/12/2026): a home feed of the new photos of the pets they
-- follow, like an Instagram feed. Galleries are already public to signed-in members (decision of 25/11/2026), so the
-- feed reads `pet_photos` as before; this adds who follows which pet, its counts, and suggestions of pets to follow.
-- Only Pet Sitters follow (founder's choice); a member sees only their own follows, never who follows a pet.

create table public.pet_follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  pet_id uuid not null references public.pets (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, pet_id)
);
create index pet_follows_pet_idx on public.pet_follows (pet_id);
alter table public.pet_follows enable row level security;

create policy pet_follows_read_own on public.pet_follows for select to authenticated
  using (follower_id = (select auth.uid()));
-- A Pet Sitter follows for themselves only, and never their own pet.
create policy pet_follows_insert_sitter on public.pet_follows for insert to authenticated
  with check (
    follower_id = (select auth.uid())
    and exists (select 1 from public.sitter_profiles s where s.id = (select auth.uid()))
    and not exists (select 1 from public.pets p where p.id = pet_id and p.owner_id = (select auth.uid()))
  );
create policy pet_follows_delete_own on public.pet_follows for delete to authenticated
  using (follower_id = (select auth.uid()));
grant select, insert, delete on public.pet_follows to authenticated;
grant all on public.pet_follows to service_role;

insert into private.rate_limit_rules (bucket, max_hits, window_seconds) values ('pet_follow', 120, 3600)
on conflict (bucket) do nothing;
create trigger a01_rate_limit before insert on public.pet_follows
  for each row execute function private.limit_member_inserts('pet_follow');

-- Counts of a pet's public page: photos, followers, likes (numbers only, never who).
create or replace function public.pet_public_counts(p_pet uuid)
returns table (photos integer, followers integer, likes integer)
language sql
volatile
security definer
set search_path = ''
as $$
  select
    (select count(*)::integer from public.pet_photos ph where ph.pet_id = p_pet),
    (select count(*)::integer from public.pet_follows f where f.pet_id = p_pet),
    (select count(*)::integer from public.photo_likes l join public.pet_photos ph on ph.id = l.photo_id where ph.pet_id = p_pet)
  where (select auth.uid()) is not null;
$$;
revoke execute on function public.pet_public_counts(uuid) from anon, public;
grant execute on function public.pet_public_counts(uuid) to authenticated;

-- Pets a Pet Sitter could follow: their clients' pets, then the pets of their requests, then pets in their city, then
-- in their country; only pets with at least one photo, never already followed, never their own. The city is the only
-- place shown (founder's choice: no address, no distance).
create or replace function public.pet_follow_suggestions(p_limit integer default 12)
returns table (pet_id uuid, name text, species text, breed_id text, owner_id uuid, owner_handle text, city_id text,
               reason text, last_photo_at timestamptz)
language sql
volatile
security definer
set search_path = ''
as $$
  with me as (
    select p.id, p.city_id, p.country from public.profiles p
    where p.id = (select auth.uid()) and exists (select 1 from public.sitter_profiles s where s.id = p.id)
  ),
  ranked as (
    select pt.id as pet_id, pt.name, pt.species, pt.breed_id, pt.owner_id, pr.handle, pr.city_id,
      case
        when exists (select 1 from public.missions m where m.sitter_id = me.id and m.owner_id = pt.owner_id
                     and m.status in ('confirmed', 'in_progress', 'completed')) then 'client'
        when exists (select 1 from public.request_pets rp join public.negotiation_threads t on t.request_id = rp.request_id
                     where rp.pet_id = pt.id and t.sitter_id = me.id) then 'request'
        when pr.city_id = me.city_id then 'city'
        else 'country'
      end as reason,
      (select max(ph.created_at) from public.pet_photos ph where ph.pet_id = pt.id) as last_photo_at
    from me
    join public.pets pt on pt.owner_id <> me.id
    join public.profiles pr on pr.id = pt.owner_id and pr.deleted_at is null and pr.country = me.country
    where not exists (select 1 from public.pet_follows f where f.follower_id = me.id and f.pet_id = pt.id)
      and exists (select 1 from public.pet_photos ph where ph.pet_id = pt.id)
  )
  select pet_id, name, species, breed_id, owner_id, handle, city_id, reason, last_photo_at
  from ranked
  order by array_position(array['client', 'request', 'city', 'country'], reason), last_photo_at desc nulls last
  limit least(greatest(p_limit, 1), 40);
$$;
revoke execute on function public.pet_follow_suggestions(integer) from anon, public;
grant execute on function public.pet_follow_suggestions(integer) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.pet_follows;
  end if;
end;
$$;
