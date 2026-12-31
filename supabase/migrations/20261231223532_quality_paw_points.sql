-- Quality in the levels (legal review, block B9, mock-up approved by the founder on 31/12/2026; ⚠️ indicative values):
-- Paw Points also reward the quality of the care, not only the number of missions. Commissions and level thresholds
-- do not change.
--  * The Owner's review, once published: 5★ +10, 4★ +5, 3★ 0, 1–2★ −10 (rounded average of the criteria).
--  * A report (First Night Update, Walk Update) the Owner likes: +2.
--  * A cancellation by the Pet Sitter: −30, −50 under 48 h before the start (not when the account is closed).
--  * At most 60 quality points per mission; the balance never goes under 0. Every change is in the ledger.

-- 1. Writing a quality change: capped, never under 0, once per (mission, reason).
create or replace function private.add_quality_points(p_sitter uuid, p_mission uuid, p_points integer, p_reason text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance integer;
  v_used integer;
  v_points integer := p_points;
begin
  if p_sitter is null or p_points = 0 then return 0; end if;
  select paw_points into v_balance from public.sitter_profiles where id = p_sitter for update;
  if not found then return 0; end if;
  if v_points > 0 then
    select coalesce(sum(points), 0) into v_used from public.paw_points_ledger
     where mission_id = p_mission and points > 0 and (reason = 'review' or reason like 'report_liked:%');
    v_points := least(v_points, 60 - v_used);
    if v_points <= 0 then return 0; end if;
  else
    v_points := greatest(v_points, -v_balance);
  end if;
  insert into public.paw_points_ledger (sitter_id, mission_id, points, reason)
  values (p_sitter, p_mission, v_points, p_reason)
  on conflict (mission_id, reason) do nothing;
  if not found then return 0; end if;
  update public.sitter_profiles set paw_points = greatest(0, paw_points + v_points) where id = p_sitter;
  return v_points;
end;
$$;
revoke execute on function private.add_quality_points(uuid, uuid, integer, text) from anon, public, authenticated;

create or replace function private.review_quality_points(p_rating numeric)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when p_rating >= 4.5 then 10 when p_rating >= 3.5 then 5 when p_rating >= 2.5 then 0 else -10 end;
$$;

-- 2. The Owner's review counts once it is published (both reviews written, or 14 days after the end).
create or replace function private.credit_review_points(p_mission uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rating numeric;
  v_sitter uuid;
begin
  select r.rating, m.sitter_id into v_rating, v_sitter
  from public.reviews r join public.missions m on m.id = r.mission_id
  where r.mission_id = p_mission and r.author_role = 'owner';
  if not found or not private.review_is_published(p_mission) then return; end if;
  perform private.add_quality_points(v_sitter, p_mission, private.review_quality_points(v_rating), 'review');
end;
$$;
revoke execute on function private.credit_review_points(uuid) from anon, public, authenticated;

create or replace function private.review_points_on_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.credit_review_points(new.mission_id);
  return null;
end;
$$;
create trigger z20_quality_points after insert on public.reviews
  for each row execute function private.review_points_on_insert();

-- The daily job also credits the reviews whose 14-day window has just passed.
create or replace function private.publish_due_reviews()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_row record;
  v_count integer := 0;
begin
  for v_row in
    select distinct m.id, m.sitter_id from public.missions m
    join public.reviews r on r.mission_id = m.id
    where m.ended_at <= now() - interval '14 days' and m.ended_at > now() - interval '16 days'
  loop
    perform private.refresh_sitter_rating(v_row.sitter_id);
    perform private.credit_review_points(v_row.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- 3. The Owner likes a report: +2, once per report.
alter table public.first_night_reports add column liked_at timestamptz;
alter table public.walk_updates add column liked_at timestamptz;

create or replace function public.like_mission_report(p_mission_id uuid, p_walk_index integer default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_done boolean;
begin
  select * into v_m from public.missions where id = p_mission_id;
  if not found or v_m.owner_id is distinct from (select auth.uid()) then raise exception 'FORBIDDEN'; end if;
  if v_m.status not in ('in_progress', 'completed') then raise exception 'INVALID_STATUS'; end if;
  if p_walk_index is null then
    update public.first_night_reports set liked_at = now() where mission_id = p_mission_id and liked_at is null;
    v_done := found;
    if not v_done and not exists (select 1 from public.first_night_reports where mission_id = p_mission_id) then
      raise exception 'REPORT_NOT_FOUND';
    end if;
  else
    update public.walk_updates set liked_at = now()
     where mission_id = p_mission_id and walk_index = p_walk_index and liked_at is null;
    v_done := found;
    if not v_done and not exists (select 1 from public.walk_updates where mission_id = p_mission_id and walk_index = p_walk_index) then
      raise exception 'REPORT_NOT_FOUND';
    end if;
  end if;
  if not v_done then return 0; end if;
  return private.add_quality_points(v_m.sitter_id, p_mission_id, 2,
    'report_liked:' || coalesce('walk_' || p_walk_index::text, 'first_night'));
end;
$$;
revoke execute on function public.like_mission_report(uuid, integer) from anon, public;
grant execute on function public.like_mission_report(uuid, integer) to authenticated;

-- 4. A cancellation by the Pet Sitter: −30, −50 under 48 h before the start (or the trial night).
create or replace function private.sitter_cancel_points()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_hours numeric;
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' and new.cancelled_by = 'sitter'
     and new.closed_by_account is null then
    v_hours := extract(epoch from (private.mission_start_at(coalesce(new.trial_date, new.start_date)) - now())) / 3600;
    perform private.add_quality_points(new.sitter_id, new.id, case when v_hours < 48 then -50 else -30 end, 'sitter_cancel');
  end if;
  return null;
end;
$$;
create trigger z30_sitter_cancel_points after update of status on public.missions
  for each row execute function private.sitter_cancel_points();
