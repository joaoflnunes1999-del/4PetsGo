-- Individuals to watch (legal review, block B4, mock-up approved by the founder on 31/12/2026): a Pet Sitter who
-- declared to act as an individual (« particulier ») and who, over the last 12 months, did more missions or received
-- more money than the limits set in private.app_settings, is listed for the founder only, with the date the limit was
-- passed and a « Contacté le… » follow-up. No blocking, no message to the Pet Sitter.
-- ⚠️ The limits are EXAMPLE values (20 missions, 3 000 in the mission's currency): the lawyer sets the real ones,
-- changed without a new version: update private.app_settings set value = '…' where key = 'individual_watch_…'.

insert into private.app_settings (key, value) values
  ('individual_watch_missions', '20'),
  ('individual_watch_cents', '300000')
on conflict (key) do nothing;

create table private.individual_watch_contacts (
  id bigint generated always as identity primary key,
  sitter_id uuid not null references public.profiles (id) on delete cascade,
  contacted_at timestamptz not null default now(),
  note text check (char_length(note) <= 500)
);
create index individual_watch_contacts_sitter_idx on private.individual_watch_contacts (sitter_id, contacted_at desc);

create or replace function public.admin_individual_watch()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_missions integer;
  v_cents bigint;
  v_out jsonb;
begin
  perform private.admin_guard();
  select (value #>> '{}')::integer into v_missions from private.app_settings where key = 'individual_watch_missions';
  select (value #>> '{}')::bigint into v_cents from private.app_settings where key = 'individual_watch_cents';
  with done as (
    select m.sitter_id, m.ended_at, w.currency, w.amount_cents,
           count(*) over (partition by m.sitter_id order by m.ended_at, m.id) as n_run,
           sum(w.amount_cents) over (partition by m.sitter_id, w.currency order by m.ended_at, m.id) as cents_run
    from public.missions m
    join public.wallet_entries w on w.mission_id = m.id and w.status <> 'cancelled'
    join public.sitter_profiles sp on sp.id = m.sitter_id and sp.sitter_status = 'individual'
    join public.profiles p on p.id = m.sitter_id and p.deleted_at is null
    where m.status = 'completed' and m.ended_at >= now() - interval '12 months'
  ),
  per as (
    select sitter_id,
           max(n_run) as missions,
           min(ended_at) filter (where n_run >= v_missions or cents_run >= v_cents) as crossed_at
    from done group by sitter_id
  ),
  money as (
    select sitter_id, jsonb_object_agg(currency, cents) as amounts
    from (select sitter_id, currency, sum(amount_cents) as cents from done group by sitter_id, currency) x
    group by sitter_id
  )
  select jsonb_build_object(
    'missions_limit', v_missions,
    'cents_limit', v_cents,
    'rows', coalesce(jsonb_agg(jsonb_build_object(
      'sitter_id', per.sitter_id,
      'handle', p.handle,
      'missions', per.missions,
      'amounts', money.amounts,
      'crossed_at', per.crossed_at,
      'contacted_at', (select max(c.contacted_at) from private.individual_watch_contacts c where c.sitter_id = per.sitter_id))
      order by per.crossed_at), '[]'::jsonb))
  into v_out
  from per join money on money.sitter_id = per.sitter_id join public.profiles p on p.id = per.sitter_id
  where per.crossed_at is not null;
  return v_out;
end;
$$;
revoke all on function public.admin_individual_watch() from public, anon;
grant execute on function public.admin_individual_watch() to authenticated;

create or replace function public.admin_mark_contacted(p_sitter_id uuid, p_note text default null)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare v_at timestamptz;
begin
  perform private.admin_guard();
  if not exists (select 1 from public.sitter_profiles where id = p_sitter_id) then raise exception 'NOT_FOUND'; end if;
  insert into private.individual_watch_contacts (sitter_id, note)
  values (p_sitter_id, nullif(private.clean_text(p_note), ''))
  returning contacted_at into v_at;
  return v_at;
end;
$$;
revoke all on function public.admin_mark_contacted(uuid, text) from public, anon;
grant execute on function public.admin_mark_contacted(uuid, text) to authenticated;
