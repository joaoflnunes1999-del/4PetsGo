-- Memberships given by the admin (founder's request, 06/12/2026): Owner Club for an Owner, 4PetsGo Pro for a Pet
-- Sitter, for 1, 3, 6, 9 or 12 months, found by the member's e-mail. A gift adds to the current end (no day lost),
-- ends by itself, can be withdrawn, and is written in a history. `club_until` / `pro_until` now take the later of the
-- paid subscription and the gifts, so every Club or Pro advantage works at once. Also: the member's app language,
-- for the e-mails sent by the server.

-- ---- The member's language (written by the app when it changes) --------------------------------------------
alter table public.profiles add column language text check (language in ('fr', 'pt', 'en', 'es', 'de', 'it', 'nl'));

-- ---- Gifts ------------------------------------------------------------------------------------------------
create table private.membership_gifts (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('club', 'pro')),
  months integer not null check (months in (1, 3, 6, 9, 12)),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_by uuid,
  -- clock_timestamp: several gifts in one transaction still keep their order in the history.
  created_at timestamptz not null default clock_timestamp(),
  revoked_at timestamptz
);
create index membership_gifts_member on private.membership_gifts (member_id, kind);
create index membership_gifts_created on private.membership_gifts (created_at desc);
alter table private.membership_gifts enable row level security;

insert into private.rate_limit_rules (bucket, max_hits, window_seconds) values ('admin_gift', 30, 3600)
  on conflict (bucket) do nothing;

-- The end of a member's gifts of a kind (withdrawn ones excluded).
create or replace function private.gift_until(p_member uuid, p_kind text)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select max(ends_at) from private.membership_gifts where member_id = p_member and kind = p_kind and revoked_at is null;
$$;

-- pro_until = the later of the paid subscription (while active) and the gifts.
create or replace function private.refresh_pro_until(p_member uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paid timestamptz;
begin
  select case when s.status in ('active', 'trialing', 'past_due') then s.current_period_end end into v_paid
  from public.sitter_subscriptions s where s.profile_id = p_member;
  update public.sitter_profiles set pro_until = nullif(greatest(coalesce(v_paid, '-infinity'), coalesce(private.gift_until(p_member, 'pro'), '-infinity')), '-infinity')
  where id = p_member;
end;
$$;

-- club_until = the later of the paid subscription (while active) and the gifts.
create or replace function private.refresh_club_until(p_member uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paid timestamptz;
  v_until timestamptz;
begin
  select case when s.status in ('active', 'trialing', 'past_due') then s.current_period_end end into v_paid
  from public.owner_subscriptions s where s.profile_id = p_member;
  v_until := nullif(greatest(coalesce(v_paid, '-infinity'), coalesce(private.gift_until(p_member, 'club'), '-infinity')), '-infinity');
  update public.profiles set club_until = v_until, owner_club = coalesce(v_until > now(), false) where id = p_member;
end;
$$;

-- The subscription triggers now go through the same rule (a gift is never lost when Stripe changes something).
create or replace function private.sync_pro_until()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_pro_until(case when tg_op = 'DELETE' then old.profile_id else new.profile_id end);
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create or replace function private.sync_club_until()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_club_until(case when tg_op = 'DELETE' then old.profile_id else new.profile_id end);
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

-- ---- Admin API (admin + second factor, like the dashboard) ---------------------------------------------------
-- What the admin sees of a member found by e-mail: enough to give the right membership, nothing more.
create or replace function public.admin_find_member(p_email text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user auth.users;
  v_p public.profiles;
  v_pro timestamptz;
begin
  perform private.admin_guard();
  select * into v_user from auth.users u where lower(u.email) = lower(trim(p_email)) limit 1;
  if not found then return null; end if;
  select * into v_p from public.profiles where id = v_user.id;
  if not found or v_p.deleted_at is not null then
    return jsonb_build_object('email', v_user.email, 'profile', false);
  end if;
  select pro_until into v_pro from public.sitter_profiles where id = v_p.id;
  return jsonb_build_object(
    'id', v_p.id, 'email', v_user.email, 'profile', true, 'role', v_p.role, 'handle', v_p.handle,
    'first_name', v_p.first_name, 'country', v_p.country, 'language', v_p.language,
    'kind', case when v_p.role = 'sitter' then 'pro' else 'club' end,
    'until', case when v_p.role = 'sitter' then v_pro else v_p.club_until end);
end;
$$;

-- Gives the member's membership (Club for an Owner, Pro for a Pet Sitter) for p_months months, added to the current
-- end. Returns what the e-mail needs.
create or replace function public.admin_grant_membership(p_email text, p_months integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_member jsonb;
  v_id uuid;
  v_kind text;
  v_start timestamptz;
  v_end timestamptz;
  v_gift uuid;
begin
  perform private.admin_guard();
  if p_months is null or p_months not in (1, 3, 6, 9, 12) then raise exception 'INVALID_DURATION'; end if;
  perform private.hit_member('admin_gift');
  v_member := public.admin_find_member(p_email);
  if v_member is null or not (v_member ->> 'profile')::boolean then raise exception 'MEMBER_NOT_FOUND'; end if;
  v_id := (v_member ->> 'id')::uuid;
  v_kind := v_member ->> 'kind';
  v_start := greatest(now(), coalesce((v_member ->> 'until')::timestamptz, now()));
  v_end := v_start + make_interval(months => p_months);
  insert into private.membership_gifts (member_id, kind, months, starts_at, ends_at, created_by)
  values (v_id, v_kind, p_months, v_start, v_end, auth.uid())
  returning id into v_gift;
  if v_kind = 'pro' then perform private.refresh_pro_until(v_id); else perform private.refresh_club_until(v_id); end if;
  return v_member || jsonb_build_object('gift_id', v_gift, 'months', p_months, 'until', v_end);
end;
$$;

-- The latest gifts, for the admin's history.
create or replace function public.admin_list_gifts(p_limit integer default 50)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.admin_guard();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', g.id, 'kind', g.kind, 'months', g.months, 'starts_at', g.starts_at, 'ends_at', g.ends_at,
      'created_at', g.created_at, 'revoked_at', g.revoked_at, 'handle', p.handle, 'email', u.email) order by g.created_at desc)
    from (select * from private.membership_gifts order by created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) g
    join public.profiles p on p.id = g.member_id
    left join auth.users u on u.id = g.member_id), '[]'::jsonb);
end;
$$;

-- Withdraws a gift: the member keeps only what is left (paid subscription, other gifts).
create or replace function public.admin_revoke_gift(p_gift uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_g private.membership_gifts;
begin
  perform private.admin_guard();
  update private.membership_gifts set revoked_at = now() where id = p_gift and revoked_at is null returning * into v_g;
  if not found then raise exception 'GIFT_NOT_FOUND'; end if;
  if v_g.kind = 'pro' then perform private.refresh_pro_until(v_g.member_id); else perform private.refresh_club_until(v_g.member_id); end if;
end;
$$;

revoke all on function public.admin_find_member(text) from public, anon;
revoke all on function public.admin_grant_membership(text, integer) from public, anon;
revoke all on function public.admin_list_gifts(integer) from public, anon;
revoke all on function public.admin_revoke_gift(uuid) from public, anon;
grant execute on function public.admin_find_member(text) to authenticated;
grant execute on function public.admin_grant_membership(text, integer) to authenticated;
grant execute on function public.admin_list_gifts(integer) to authenticated;
grant execute on function public.admin_revoke_gift(uuid) to authenticated;
