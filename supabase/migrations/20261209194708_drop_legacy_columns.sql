-- Clean-up of leftovers no code uses any more (founder's go-ahead of 09/12/2026, « Limpa tudo »).
-- 1. Old withdrawals: Stripe pays out by itself (stripe-jobs transfers); `payouts` never had a row.
alter table public.wallet_entries drop column payout_id;
drop table public.payouts;

-- 2. « Second month free » offer of 4PetsGo Pro, withdrawn on 07/12/2026.
alter table public.sitter_subscriptions drop column second_month_offered;

-- 3. profiles.owner_club, kept in step with club_until for old app versions: club_until (private.is_club) is the
--    only source now. missions.owner_club (the fee actually paid) stays.
create or replace function private.protect_profile_server_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_server() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.club_until := null;
  else
    new.club_until := old.club_until;
    new.role := old.role;
  end if;
  return new;
end;
$$;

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
  update public.profiles set club_until = v_until where id = p_member;
end;
$$;

-- settle_mission_end and close_my_account: only their owner_club line changes.
do $$
declare
  v_src text;
begin
  v_src := pg_get_functiondef('private.settle_mission_end(uuid, text)'::regprocedure);
  if position('select owner_club into v_owner_club from public.profiles where id = v_m.owner_id;' in v_src) = 0 then
    raise exception 'settle_mission_end changed';
  end if;
  execute replace(v_src, 'select owner_club into v_owner_club from public.profiles where id = v_m.owner_id;',
                         'v_owner_club := private.is_club(v_m.owner_id);');

  v_src := pg_get_functiondef('public.close_my_account()'::regprocedure);
  if v_src !~ E',\\s*owner_club = false' then
    raise exception 'close_my_account changed';
  end if;
  execute regexp_replace(v_src, E',\\s*owner_club = false', '');
end;
$$;

alter table public.profiles drop column owner_club;

-- 4. Members who never sent their language (older app versions): their country's, French for all of them.
update public.profiles set language = 'fr' where language is null and country in ('FR', 'CH');
