-- Pet Sitter statistics (founder's request, 03/12/2026): how often a Pet Sitter appears in searches, how many
-- members open their profile, how many requests, missions and earnings follow, how fast they answer, how their
-- price compares with their area, their ratings by criterion and their returning clients.
--
-- Privacy: the Pet Sitter only ever sees counts. Who saw them stays on the server (no policy on the table, only
-- the two functions below touch it); an area price is shown only when it mixes at least 3 missions of 2 other
-- Pet Sitters, so no single colleague's price can be read from it.

create table public.sitter_stat_events (
  sitter_id uuid not null references public.profiles (id) on delete cascade,
  viewer_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('impression', 'profile_view')),
  day date not null default current_date,
  -- One count per member, Pet Sitter, kind and day: reloading a search never inflates the numbers.
  primary key (sitter_id, kind, day, viewer_id)
);
create index sitter_stat_events_viewer_idx on public.sitter_stat_events (viewer_id);
alter table public.sitter_stat_events enable row level security;
grant all on public.sitter_stat_events to service_role;

insert into private.rate_limit_rules (bucket, max_hits, window_seconds) values ('stat_event', 240, 3600)
on conflict (bucket) do nothing;

-- The app tells the server which Pet Sitters a member was shown (search list or map) or opened (profile).
-- At most 60 at a time; oneself and non-Pet Sitters are ignored.
create or replace function public.record_sitter_views(p_kind text, p_sitter_ids uuid[])
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_n integer;
begin
  if v_me is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_kind not in ('impression', 'profile_view') then raise exception 'INVALID_KIND'; end if;
  if p_sitter_ids is null or cardinality(p_sitter_ids) = 0 then return 0; end if;
  if cardinality(p_sitter_ids) > 60 then raise exception 'TOO_MANY'; end if;
  perform private.hit_member('stat_event');
  insert into public.sitter_stat_events (sitter_id, viewer_id, kind)
  select distinct s.id, v_me, p_kind
  from public.sitter_profiles s
  join public.profiles p on p.id = s.id and p.deleted_at is null
  where s.id = any (p_sitter_ids) and s.id <> v_me
  on conflict do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.record_sitter_views(text, uuid[]) from public, anon;
grant execute on function public.record_sitter_views(text, uuid[]) to authenticated;

-- The calling Pet Sitter's statistics over the last 7, 30 or 90 days (with the period before, to show a trend).
create or replace function public.my_sitter_stats(p_days integer default 30)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_from timestamptz;
  v_prev timestamptz;
  v_lat double precision;
  v_lng double precision;
  v_out jsonb;
begin
  if v_me is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_days not in (7, 30, 90) then raise exception 'INVALID_PERIOD'; end if;
  select s.lat, s.lng into v_lat, v_lng from public.sitter_profiles s where s.id = v_me;
  if not found then raise exception 'SITTERS_ONLY'; end if;
  v_from := now() - make_interval(days => p_days);
  v_prev := now() - make_interval(days => 2 * p_days);

  with threads as (
    select t.request_id, t.status, r.created_at,
      (select min(o.created_at) from public.offers o
        where o.request_id = t.request_id and o.sitter_id = v_me and o.by_party = 'sitter') as first_counter,
      case when r.locked_sitter_id = v_me then r.locked_at end as locked_at
    from public.negotiation_threads t
    join public.booking_requests r on r.id = t.request_id
    where t.sitter_id = v_me and r.created_at >= v_prev
  ),
  cur as (select * from threads where created_at >= v_from),
  answered as (
    select *, least(first_counter, locked_at) as first_answer from cur
    where first_counter is not null or locked_at is not null or status in ('agreed', 'declined')
  ),
  zone as (
    select m.price_cents::numeric / greatest(1, (m.end_date - m.start_date + 1))
             / greatest(1, (select count(*) from public.request_pets rp where rp.request_id = m.request_id)) as per_day,
           r.service, m.sitter_id
    from public.missions m
    join public.booking_requests r on r.id = m.request_id
    join public.sitter_profiles s on s.id = m.sitter_id
    where m.sitter_id <> v_me and m.status <> 'cancelled' and m.created_at >= now() - interval '180 days'
      and sqrt(power((s.lat - v_lat) * 111, 2) + power((s.lng - v_lng) * 111 * cos(radians(v_lat)), 2)) <= 25
  ),
  mine as (
    select m.price_cents::numeric / greatest(1, (m.end_date - m.start_date + 1))
             / greatest(1, (select count(*) from public.request_pets rp where rp.request_id = m.request_id)) as per_day,
           r.service, r.currency
    from public.missions m
    join public.booking_requests r on r.id = m.request_id
    where m.sitter_id = v_me and m.status <> 'cancelled' and m.created_at >= now() - interval '180 days'
  )
  select jsonb_build_object(
    'days', p_days,
    'impressions', (select count(*) from public.sitter_stat_events e
                     where e.sitter_id = v_me and e.kind = 'impression' and e.day >= v_from::date),
    'impressionsBefore', (select count(*) from public.sitter_stat_events e
                     where e.sitter_id = v_me and e.kind = 'impression' and e.day >= v_prev::date and e.day < v_from::date),
    'profileViews', (select count(*) from public.sitter_stat_events e
                     where e.sitter_id = v_me and e.kind = 'profile_view' and e.day >= v_from::date),
    'profileViewsBefore', (select count(*) from public.sitter_stat_events e
                     where e.sitter_id = v_me and e.kind = 'profile_view' and e.day >= v_prev::date and e.day < v_from::date),
    'requests', (select count(*) from cur),
    'requestsBefore', (select count(*) from threads where created_at < v_from),
    'answered', (select count(*) from answered),
    'medianAnswerMinutes', (select round(extract(epoch from percentile_cont(0.5) within group (order by first_answer - created_at)) / 60)
                            from answered where first_answer is not null),
    'agreed', (select count(*) from public.missions m where m.sitter_id = v_me and m.created_at >= v_from),
    'completed', (select count(*) from public.missions m where m.sitter_id = v_me and m.status = 'completed' and m.ended_at >= v_from),
    'cancelledByMe', (select count(*) from public.missions m where m.sitter_id = v_me and m.cancelled_by = 'sitter' and m.cancelled_at >= v_from),
    'earnings', coalesce((select jsonb_agg(jsonb_build_object('month', month, 'currency', currency, 'cents', cents) order by month)
                 from (select to_char(date_trunc('month', w.available_at), 'YYYY-MM') as month, w.currency, sum(w.amount_cents)::integer as cents
                       from public.wallet_entries w
                       where w.sitter_id = v_me and w.status in ('available', 'paid_out')
                         and w.available_at >= date_trunc('month', now()) - interval '5 months'
                       group by 1, 2) e), '[]'::jsonb),
    'prices', coalesce((select jsonb_agg(jsonb_build_object(
                  'service', p.service, 'currency', p.currency, 'mineCents', p.mine_cents,
                  'areaCents', (select case when count(*) >= 3 and count(distinct z.sitter_id) >= 2 then round(avg(z.per_day))::integer end
                                from zone z where z.service = p.service)))
                 from (select service, min(currency) as currency, round(avg(per_day))::integer as mine_cents from mine group by service) p), '[]'::jsonb),
    'ratings', (select jsonb_build_object(
                  'count', count(*),
                  'care', round(avg((rv.criteria ->> 'care')::numeric), 1),
                  'communication', round(avg((rv.criteria ->> 'communication')::numeric), 1),
                  'punctuality', round(avg((rv.criteria ->> 'punctuality')::numeric), 1),
                  'overall', round(avg((rv.criteria ->> 'overall')::numeric), 1))
                from public.reviews rv
                where rv.target_id = v_me and rv.author_role = 'owner' and private.review_is_published(rv.mission_id)),
    'clients', (select count(distinct m.owner_id) from public.missions m where m.sitter_id = v_me and m.status = 'completed'),
    'returningClients', (select count(*) from (select m.owner_id from public.missions m
                          where m.sitter_id = v_me and m.status = 'completed' group by m.owner_id having count(*) >= 2) x)
  ) into v_out;
  return v_out;
end;
$$;
revoke all on function public.my_sitter_stats(integer) from public, anon;
grant execute on function public.my_sitter_stats(integer) to authenticated;
