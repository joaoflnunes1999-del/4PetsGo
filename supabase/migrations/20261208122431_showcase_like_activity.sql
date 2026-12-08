-- Likes on a Pet Sitter Pro's photos and stories, for the bell of their Accueil (founder's request, 08/12/2026, as the
-- Owner's bell shows the likes on their pets' photos): who liked which photo, when, and whether it was a story.
-- Only the Pet Sitter's own photos, never their own likes, never deleted members.
create function public.showcase_like_activity(p_limit integer default 50)
returns table (photo_id uuid, kind text, member_id uuid, handle text, first_name text, avatar_path text, created_at timestamptz)
language sql
volatile
security definer
set search_path = ''
as $$
  select l.photo_id, ph.kind, l.member_id, pr.handle, pr.first_name, pr.avatar_path, l.created_at
  from public.showcase_likes l
  join public.sitter_showcase_photos ph on ph.id = l.photo_id
  join public.profiles pr on pr.id = l.member_id
  where ph.sitter_id = (select auth.uid()) and l.member_id <> (select auth.uid()) and pr.deleted_at is null
  order by l.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;
revoke execute on function public.showcase_like_activity(integer) from anon, public;
grant execute on function public.showcase_like_activity(integer) to authenticated;
