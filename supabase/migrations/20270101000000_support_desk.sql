-- Support desk and the admin's « À faire » tab (founder's request of 31/12/2026, mock-ups approved):
--   * numbered tickets (from 1001) sent by members (« Signaler un problème »), with an optional screenshot (erased
--     after 90 days) and, only if the member ticks it, the mission's conversation;
--   * a pre-analysis of plain facts from the database, frozen when the ticket is sent (no AI, nothing leaves);
--   * the support's replies (the Edge Function `support-reply` e-mails the member that a reply waits in the app,
--     never the reply itself), the member's answers, « Traité » closes;
--   * 2 new tickets a day per member, 10 answers a day (private.rate_limit_rules);
--   * app errors caught by the app, grouped (no personal data: e-mails and long numbers removed);
--   * alerts written by the server (an account with a gifted membership deleted, a gift ending in 7 days, a Stripe
--     transfer or refund that failed) and the admin's own tasks.
-- Everything new for the admin writes a line in admin_pulses, so the red count moves without polling.
-- ⚠️ How long tickets are kept after they are closed: to be set with the lawyer (kept for now; screenshots 90 days).

-- ---- Tickets -----------------------------------------------------------------------------------------------------
create sequence public.support_ticket_number start 1001;

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  number bigint not null unique default nextval('public.support_ticket_number'),
  member_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('bug', 'payment', 'mission', 'member', 'other')),
  mission_id uuid references public.missions (id) on delete set null,
  -- The member the ticket is about (the other party of the mission, for « Comportement d'un membre »).
  about_member uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(body) between 1 and 2000),
  include_chat boolean not null default false,
  screenshot_path text check (char_length(screenshot_path) <= 300),
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  facts jsonb not null default '{}'::jsonb,
  admin_note text check (char_length(admin_note) <= 1000),
  last_support_at timestamptz,
  member_read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);
alter sequence public.support_ticket_number owned by public.support_tickets.number;
create index support_tickets_member_idx on public.support_tickets (member_id, created_at desc);
create index support_tickets_status_idx on public.support_tickets (status, updated_at desc);
create index support_tickets_about_idx on public.support_tickets (about_member, created_at) where about_member is not null;
create index support_tickets_mission_idx on public.support_tickets (mission_id) where mission_id is not null;

create table public.support_messages (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references public.support_tickets (id) on delete cascade,
  author text not null check (author in ('member', 'support')),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default clock_timestamp()
);
create index support_messages_ticket_idx on public.support_messages (ticket_id, id);

-- The member reads their tickets through my_support_tickets / my_support_ticket (facts and the admin's note stay for
-- the admin) and their messages directly (Realtime: a reply from the support arrives live). Writes go through functions.
alter table public.support_tickets enable row level security;
alter table public.support_messages enable row level security;
create policy support_tickets_admin on public.support_tickets for select to authenticated using ((select private.admin_reader()));
create policy support_tickets_own on public.support_tickets for select to authenticated using (member_id = (select auth.uid()));
create policy support_messages_admin on public.support_messages for select to authenticated using ((select private.admin_reader()));
create policy support_messages_own on public.support_messages for select to authenticated
  using (exists (select 1 from public.support_tickets t where t.id = ticket_id and t.member_id = (select auth.uid())));
revoke all on public.support_tickets, public.support_messages from anon, authenticated;
-- Only what the messages' policy needs to find the ticket's member.
grant select (id, member_id) on public.support_tickets to authenticated;
grant select on public.support_messages to authenticated;
grant all on public.support_tickets, public.support_messages to service_role;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.support_messages;
  end if;
end $$;

insert into private.rate_limit_rules (bucket, max_hits, window_seconds) values
  ('support_ticket', 2, 86400),
  ('support_reply', 10, 86400),
  ('client_error', 30, 3600)
on conflict (bucket) do nothing;

-- Screenshots: private bucket, own folder, read by the member and the admin (second factor).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('support-files', 'support-files', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy support_files_read on storage.objects for select to authenticated
  using (bucket_id = 'support-files' and (
    (storage.foldername(name))[1] = (select auth.uid())::text or (select private.admin_reads())));
create policy support_files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'support-files' and (storage.foldername(name))[1] = (select auth.uid())::text
              and private.storage_quota_ok('support-files', 4, 20));

-- « 45,00 € », « 45,00 CHF » (the admin reads French).
create or replace function private.fr_money(p_cents bigint, p_currency text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(to_char(coalesce(p_cents, 0) / 100.0, 'FM999999990.00'), '.', ',')
         || case when p_currency = 'CHF' then ' CHF' else ' €' end;
$$;

create or replace function private.fr_date(p timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(p at time zone 'Europe/Paris', 'DD/MM HH24:MI');
$$;

-- ---- App errors ---------------------------------------------------------------------------------------------------
create table private.client_errors (
  fingerprint text primary key,
  message text not null,
  screen text,
  app_version text,
  platform text,
  hits integer not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'fixed')),
  fixed_at timestamptz
);
create index client_errors_last_idx on private.client_errors (status, last_at desc);
create table private.client_error_hits (
  id bigint generated always as identity primary key,
  fingerprint text not null references private.client_errors (fingerprint) on delete cascade,
  member_id uuid,
  platform text,
  at timestamptz not null default now()
);
create index client_error_hits_fp_idx on private.client_error_hits (fingerprint, at);
create index client_error_hits_member_idx on private.client_error_hits (member_id, at) where member_id is not null;

-- No personal data in an error: e-mails, long numbers and ids are replaced before anything is kept.
create or replace function private.scrub_error(p text, p_max integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(left(btrim(regexp_replace(regexp_replace(regexp_replace(
           private.clean_text(coalesce(p, '')),
           '[^\s@]+@[^\s@]+\.[^\s@]+', '[e-mail]', 'g'),
           '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', ':id', 'g'),
           '[0-9][0-9 .-]{5,}[0-9]', '#', 'g')), p_max), '');
$$;

create or replace function public.report_client_error(p_message text, p_screen text default null, p_version text default null, p_platform text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_message text := private.scrub_error(p_message, 300);
  v_screen text := private.scrub_error(p_screen, 120);
  v_version text := left(private.clean_text(coalesce(p_version, '')), 40);
  v_platform text := case when p_platform in ('web', 'ios', 'android') then p_platform else null end;
  v_fp text;
  v_prev text;
begin
  -- Members only (founder's decision of 01/01/2027): an account has passed the captcha, a robot cannot fill the list.
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  perform private.hit('client_error', auth.uid()::text);
  if v_message is null then return; end if;
  v_fp := md5(regexp_replace(v_message, '[0-9]+', '#', 'g') || '|' || coalesce(v_screen, ''));
  select status into v_prev from private.client_errors where fingerprint = v_fp;
  insert into private.client_errors as e (fingerprint, message, screen, app_version, platform)
  values (v_fp, v_message, v_screen, nullif(v_version, ''), v_platform)
  on conflict (fingerprint) do update set
    hits = e.hits + 1,
    last_at = now(),
    app_version = coalesce(excluded.app_version, e.app_version),
    platform = case when e.platform is null or e.platform = excluded.platform then excluded.platform else 'plusieurs' end,
    -- A fixed bug that comes back is open again.
    status = 'open',
    fixed_at = null;
  insert into private.client_error_hits (fingerprint, member_id, platform) values (v_fp, auth.uid(), v_platform);
  -- A new error, or a fixed one back: the admin's count moves.
  if v_prev is null or v_prev = 'fixed' then
    perform private.admin_pulse('client_error', null, null, null);
  end if;
end;
$$;
revoke all on function public.report_client_error(text, text, text, text) from public, anon;
grant execute on function public.report_client_error(text, text, text, text) to authenticated;

-- ---- Pre-analysis -------------------------------------------------------------------------------------------------
-- Plain facts when the ticket is sent: { flags: [{level, text}], rows: [{label, value}], timeline: [{at, text}] }.
create or replace function private.ticket_facts(p_member uuid, p_kind text, p_mission uuid, p_about uuid, p_ticket uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  m public.missions;
  pay public.mission_payments;
  v_cur text;
  v_flags jsonb := '[]'::jsonb;
  v_rows jsonb := '[]'::jsonb;
  v_timeline jsonb := '[]'::jsonb;
  v_about public.profiles;
  v_n integer;
  v_same integer;
  r record;
begin
  if p_mission is not null then
    select * into m from public.missions where id = p_mission;
  end if;
  if m.id is not null then
    select coalesce(pc.currency, 'EUR') into v_cur
    from public.profiles o left join public.pricing_config pc on pc.country = o.country where o.id = m.owner_id;
    v_rows := v_rows || jsonb_build_object('label', 'Mission',
      'value', case m.status when 'pending_payment' then 'en attente du paiement' when 'confirmed' then 'confirmée'
                             when 'in_progress' then 'en cours' when 'completed' then 'terminée' when 'cancelled' then 'annulée'
                             else m.status end || ' · du ' || to_char(m.start_date, 'DD/MM') || ' au ' || to_char(m.end_date, 'DD/MM') || ' · '
               || private.fr_money(m.price_cents, v_cur));
    select * into pay from public.mission_payments where mission_id = m.id;
    if pay.mission_id is not null then
      v_cur := pay.currency;
      v_rows := v_rows || jsonb_build_object('label', 'Paiement',
        'value', private.fr_money(pay.amount_cents, pay.currency) || ' · ' ||
                 case pay.status when 'paid' then 'réussi le ' || private.fr_date(pay.paid_at)
                                 when 'open' then 'commencé, pas payé' else 'expiré' end);
      v_rows := v_rows || jsonb_build_object('label', 'Remboursé', 'value',
        case when pay.refunded_cents > 0 then private.fr_money(pay.refunded_cents, pay.currency) else 'rien' end);
      v_rows := v_rows || jsonb_build_object('label', 'Versé au Pet Sitter', 'value',
        case when pay.transferred_cents > 0 then private.fr_money(pay.transferred_cents, pay.currency) else 'rien' end);
      if pay.status = 'paid' and m.status = 'cancelled' and pay.refunded_cents = 0
         and not exists (select 1 from private.stripe_jobs j where j.mission_id = m.id and j.kind = 'refund' and j.status in ('pending', 'done')) then
        v_flags := v_flags || jsonb_build_object('level', 'red', 'text', 'Mission annulée et payée, aucun remboursement prévu');
      end if;
    elsif p_kind = 'payment' then
      v_flags := v_flags || jsonb_build_object('level', 'gold', 'text', 'Aucun paiement enregistré pour cette mission');
    end if;
    for r in select j.kind, j.amount_cents, j.status, j.last_error, j.run_after from private.stripe_jobs j
             where j.mission_id = m.id order by j.id loop
      v_rows := v_rows || jsonb_build_object('label', case r.kind when 'refund' then 'Remboursement' else 'Virement' end,
        'value', private.fr_money(r.amount_cents, v_cur) || ' · ' ||
                 case r.status when 'done' then 'fait' when 'pending' then 'prévu le ' || private.fr_date(r.run_after)
                               when 'failed' then 'en échec' else 'annulé' end);
      if r.status = 'failed' then
        v_flags := v_flags || jsonb_build_object('level', 'red', 'text',
          (case r.kind when 'refund' then 'Remboursement' else 'Virement' end) || ' de ' || private.fr_money(r.amount_cents, v_cur)
          || ' en échec' || coalesce(' : ' || left(r.last_error, 120), ''));
      end if;
    end loop;
    if m.cancelled_at is not null then
      v_rows := v_rows || jsonb_build_object('label', 'Annulée', 'value',
        'par ' || case m.cancelled_by when 'owner' then 'le propriétaire' else 'le Pet Sitter' end || ' le ' || private.fr_date(m.cancelled_at));
    end if;
    if m.started_at is not null and (m.started_at at time zone 'Europe/Paris')::date > m.start_date then
      v_flags := v_flags || jsonb_build_object('level', 'gold', 'text',
        'Remise le ' || to_char(m.started_at at time zone 'Europe/Paris', 'DD/MM') || ' au lieu du ' || to_char(m.start_date, 'DD/MM'));
    end if;
    -- Timeline: what the app recorded, and when each party wrote first (times only, never the text).
    select coalesce(jsonb_agg(jsonb_build_object('at', x.at, 'text', x.text) order by x.at), '[]'::jsonb) into v_timeline
    from (
      select m.start_date::timestamptz as at, 'Début prévu'::text as text
      union all select m.confirmed_at, 'Mission confirmée' where m.confirmed_at is not null
      union all select e.created_at,
        case e.kind when 'started' then 'Code de dépôt saisi' when 'pickup_code_generated' then 'Code de fin généré'
                    when 'completed' then 'Mission terminée' when 'cancelled' then 'Mission annulée'
                    when 'end_requested' then 'Fin demandée' when 'first_night_update' then 'First Night envoyé'
                    when 'auto_ended' then 'Terminée automatiquement' end
      from public.mission_events e
      where e.mission_id = m.id and e.kind in ('started', 'pickup_code_generated', 'completed', 'cancelled', 'end_requested', 'first_night_update', 'auto_ended')
      union all select min(g.created_at), '1er message du propriétaire' from public.messages g
        where g.mission_id = m.id and g.sender_id = m.owner_id having min(g.created_at) is not null
      union all select min(g.created_at), '1er message du Pet Sitter' from public.messages g
        where g.mission_id = m.id and g.sender_id = m.sitter_id having min(g.created_at) is not null
    ) x where x.at is not null;
    select count(*) into v_n from public.mission_events e where e.mission_id = m.id and e.kind = 'walk_update';
    if v_n > 0 then v_rows := v_rows || jsonb_build_object('label', 'Walk Updates', 'value', v_n::text); end if;
  end if;

  -- The member the ticket is about.
  if p_about is not null then
    select * into v_about from public.profiles where id = p_about;
    select count(*) into v_n from public.support_tickets t
    where t.about_member = p_about and t.created_at > now() - interval '30 days' and t.id <> p_ticket;
    if v_n >= 2 then
      v_flags := v_flags || jsonb_build_object('level', 'gold', 'text',
        (v_n + 1)::text || 'ᵉ signalement contre @' || v_about.handle || ' en 30 jours');
    elsif v_n = 1 then
      v_rows := v_rows || jsonb_build_object('label', 'Signalements contre @' || v_about.handle, 'value', '1 autre en 30 jours');
    end if;
    if v_about.role = 'sitter' then
      select s.rating, s.review_count, s.sitter_status into r from public.sitter_profiles s where s.id = p_about;
      v_rows := v_rows || jsonb_build_object('label', 'Note moyenne', 'value',
        case when r.review_count > 0 then replace(to_char(r.rating, 'FM0.0'), '.', ',') || ' (' || r.review_count || ' avis)' else 'pas encore d''avis' end);
    else
      select avg(v.rating), count(*) into r from public.reviews v where v.target_id = p_about;
      v_rows := v_rows || jsonb_build_object('label', 'Note moyenne', 'value',
        case when r.count > 0 then replace(to_char(r.avg, 'FM0.0'), '.', ',') || ' (' || r.count || ' avis)' else 'pas encore d''avis' end);
    end if;
    select count(*) into v_n from public.missions x
    where x.cancelled_at > now() - interval '90 days'
      and ((x.cancelled_by = 'sitter' and x.sitter_id = p_about) or (x.cancelled_by = 'owner' and x.owner_id = p_about));
    v_rows := v_rows || jsonb_build_object('label', 'Annulations', 'value', v_n || ' en 90 jours');
    v_rows := v_rows || jsonb_build_object('label', 'Compte', 'value',
      'depuis ' || to_char(v_about.created_at, 'MM/YYYY') || ' · ' ||
      case when v_about.deleted_at is not null then 'supprimé'
           when v_about.role = 'owner' then 'Propriétaire'
           when (select s.sitter_status from public.sitter_profiles s where s.id = p_about) = 'professional' then 'Professionnel'
           else 'Particulier' end);
  end if;

  -- Bugs: the app errors of this member in the hour before the ticket.
  if p_kind = 'bug' then
    select count(*) into v_n from private.client_error_hits h where h.member_id = p_member and h.at > now() - interval '1 hour';
    if v_n > 0 then
      v_flags := v_flags || jsonb_build_object('level', 'gold', 'text', v_n || ' erreur(s) de l''app dans l''heure avant le signalement');
      for r in select e.message, e.screen, e.app_version, h.platform, max(h.at) as at
               from private.client_error_hits h join private.client_errors e on e.fingerprint = h.fingerprint
               where h.member_id = p_member and h.at > now() - interval '1 hour'
               group by e.message, e.screen, e.app_version, h.platform order by max(h.at) desc limit 5 loop
        v_rows := v_rows || jsonb_build_object('label', private.fr_date(r.at),
          'value', left(r.message, 140) || coalesce(' · ' || r.screen, '') || coalesce(' · ' || r.app_version, '') || coalesce(' · ' || r.platform, ''));
      end loop;
    else
      v_rows := v_rows || jsonb_build_object('label', 'Erreurs de l''app', 'value', 'aucune dans l''heure avant le signalement');
    end if;
  end if;

  -- The same problem sent by others this week (same mission or same member).
  select count(*) into v_same from public.support_tickets t
  where t.id <> p_ticket and t.member_id <> p_member and t.created_at > now() - interval '7 days'
    and ((p_mission is not null and t.mission_id = p_mission) or (p_about is not null and t.about_member = p_about));
  if v_same > 0 then
    v_flags := v_flags || jsonb_build_object('level', 'gold', 'text', v_same || ' autre(s) signalement(s) sur le même sujet cette semaine');
  end if;

  return jsonb_build_object('flags', v_flags, 'rows', v_rows, 'timeline', v_timeline, 'at', now());
end;
$$;
revoke all on function private.ticket_facts(uuid, text, uuid, uuid, uuid) from public, anon, authenticated;

-- ---- Member functions ---------------------------------------------------------------------------------------------
create or replace function public.create_support_ticket(
  p_kind text, p_body text, p_mission uuid default null, p_include_chat boolean default false, p_screenshot text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_body text := left(private.clean_text(p_body, true), 2000);
  m public.missions;
  v_about uuid;
  t public.support_tickets;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_kind not in ('bug', 'payment', 'mission', 'member', 'other') then raise exception 'INVALID_KIND'; end if;
  if coalesce(v_body, '') = '' then raise exception 'TEXT_REQUIRED'; end if;
  if p_mission is not null then
    select * into m from public.missions where id = p_mission and v_uid in (owner_id, sitter_id);
    if m.id is null then raise exception 'NOT_FOUND'; end if;
    if p_kind = 'member' then
      v_about := case when m.owner_id = v_uid then m.sitter_id else m.owner_id end;
    end if;
  end if;
  if p_screenshot is not null and (split_part(p_screenshot, '/', 1) <> v_uid::text or not private.is_safe_path(p_screenshot)) then
    raise exception 'INVALID_PATH';
  end if;
  perform private.hit('support_ticket', v_uid::text);
  insert into public.support_tickets (member_id, kind, mission_id, about_member, body, include_chat, screenshot_path)
  values (v_uid, p_kind, m.id, v_about, v_body, coalesce(p_include_chat, false) and m.id is not null, p_screenshot)
  returning * into t;
  update public.support_tickets set facts = private.ticket_facts(v_uid, p_kind, m.id, v_about, t.id) where id = t.id;
  insert into public.support_messages (ticket_id, author, body) values (t.id, 'member', v_body);
  perform private.admin_pulse('support_ticket', p_kind, v_uid);
  return jsonb_build_object('id', t.id, 'number', t.number);
end;
$$;
revoke all on function public.create_support_ticket(text, text, uuid, boolean, text) from public, anon;
grant execute on function public.create_support_ticket(text, text, uuid, boolean, text) to authenticated;

create or replace function public.reply_support_ticket(p_ticket uuid, p_body text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_body text := left(private.clean_text(p_body, true), 2000);
  t public.support_tickets;
begin
  select * into t from public.support_tickets where id = p_ticket and member_id = v_uid;
  if t.id is null then raise exception 'NOT_FOUND'; end if;
  if t.status = 'closed' then raise exception 'TICKET_CLOSED'; end if;
  if coalesce(v_body, '') = '' then raise exception 'TEXT_REQUIRED'; end if;
  perform private.hit('support_reply', v_uid::text);
  insert into public.support_messages (ticket_id, author, body) values (t.id, 'member', v_body);
  update public.support_tickets set status = 'open', updated_at = now(), member_read_at = now() where id = t.id;
  perform private.admin_pulse('support_reply', t.kind, v_uid);
end;
$$;
revoke all on function public.reply_support_ticket(uuid, text) from public, anon;
grant execute on function public.reply_support_ticket(uuid, text) to authenticated;

create or replace function public.my_support_tickets()
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'number', t.number, 'kind', t.kind, 'status', t.status, 'mission_id', t.mission_id,
    'mission_start', m.start_date, 'created_at', t.created_at, 'updated_at', t.updated_at, 'closed_at', t.closed_at,
    'last_support_at', t.last_support_at, 'member_read_at', t.member_read_at) order by t.created_at desc), '[]'::jsonb)
  from public.support_tickets t left join public.missions m on m.id = t.mission_id
  where t.member_id = auth.uid();
$$;
revoke all on function public.my_support_tickets() from public, anon;
grant execute on function public.my_support_tickets() to authenticated;

-- One ticket with its conversation; reading it marks the support's replies as read.
create or replace function public.my_support_ticket(p_ticket uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  t public.support_tickets;
  v_other text;
begin
  select * into t from public.support_tickets where id = p_ticket and member_id = auth.uid();
  if t.id is null then raise exception 'NOT_FOUND'; end if;
  update public.support_tickets set member_read_at = now() where id = t.id;
  select p.handle into v_other from public.missions m
  join public.profiles p on p.id = case when m.owner_id = t.member_id then m.sitter_id else m.owner_id end
  where m.id = t.mission_id;
  return jsonb_build_object(
    'id', t.id, 'number', t.number, 'kind', t.kind, 'status', t.status, 'mission_id', t.mission_id,
    'mission_start', (select start_date from public.missions where id = t.mission_id), 'other_handle', v_other,
    'include_chat', t.include_chat, 'has_screenshot', t.screenshot_path is not null,
    'created_at', t.created_at, 'closed_at', t.closed_at,
    'messages', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'author', s.author, 'body', s.body, 'at', s.created_at) order by s.id)
                          from public.support_messages s where s.ticket_id = t.id), '[]'::jsonb));
end;
$$;
revoke all on function public.my_support_ticket(uuid) from public, anon;
grant execute on function public.my_support_ticket(uuid) to authenticated;

-- ---- Alerts and tasks -----------------------------------------------------------------------------------------------
create table private.admin_alerts (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('gift_lost', 'gift_ending', 'payment_failed')),
  ref text not null,
  member_id uuid,
  data jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'done', 'ignored')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (kind, ref)
);
create index admin_alerts_open_idx on private.admin_alerts (status, created_at desc);

create or replace function private.add_admin_alert(p_kind text, p_ref text, p_member uuid, p_data jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  insert into private.admin_alerts (kind, ref, member_id, data) values (p_kind, p_ref, p_member, p_data)
  on conflict (kind, ref) do nothing;
  if found then perform private.admin_pulse('admin_alert', p_kind, p_member); end if;
end;
$$;
revoke all on function private.add_admin_alert(text, text, uuid, jsonb) from public, anon, authenticated;

-- An account deleted while a gifted membership still runs (the handle before it is anonymized).
create or replace function private.alert_gift_lost()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare g record;
begin
  for g in select id, kind, months, ends_at from private.membership_gifts
           where member_id = new.id and revoked_at is null and ends_at > now() loop
    perform private.add_admin_alert('gift_lost', g.id::text, new.id,
      jsonb_build_object('handle', old.handle, 'kind', g.kind, 'months', g.months, 'ends_at', g.ends_at));
  end loop;
  return null;
end;
$$;
create trigger z91_alert_gift_lost after update of deleted_at on public.profiles
  for each row when (new.deleted_at is not null and old.deleted_at is null)
  execute function private.alert_gift_lost();

-- A Stripe transfer or refund that failed for good.
create or replace function private.alert_payment_failed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.add_admin_alert('payment_failed', new.id::text, null,
    jsonb_build_object('mission_id', new.mission_id, 'kind', new.kind, 'amount_cents', new.amount_cents,
                       'currency', (select p.currency from public.mission_payments p where p.mission_id = new.mission_id),
                       'error', left(new.last_error, 200)));
  return null;
end;
$$;
create trigger z91_alert_failed after update of status on private.stripe_jobs
  for each row when (new.status = 'failed' and old.status <> 'failed')
  execute function private.alert_payment_failed();

-- Every morning: gifts that end within 7 days (member still here, no paid subscription of the same kind after it).
create or replace function private.alert_gifts_ending()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare g record;
begin
  for g in
    select mg.id, mg.member_id, mg.kind, mg.ends_at, p.handle from private.membership_gifts mg
    join public.profiles p on p.id = mg.member_id and p.deleted_at is null
    where mg.revoked_at is null and mg.ends_at between now() and now() + interval '7 days'
      and mg.ends_at = private.gift_until(mg.member_id, mg.kind)
      and not exists (select 1 from public.sitter_subscriptions s where mg.kind = 'pro' and s.profile_id = mg.member_id
                        and s.status in ('active', 'trialing') and s.current_period_end > mg.ends_at)
      and not exists (select 1 from public.owner_subscriptions s where mg.kind = 'club' and s.profile_id = mg.member_id
                        and s.status in ('active', 'trialing') and s.current_period_end > mg.ends_at)
  loop
    perform private.add_admin_alert('gift_ending', g.id::text, g.member_id,
      jsonb_build_object('handle', g.handle, 'kind', g.kind, 'ends_at', g.ends_at));
  end loop;
end;
$$;
revoke execute on function private.alert_gifts_ending() from anon, public, authenticated;

create table private.admin_tasks (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 200),
  due_on date,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---- Admin functions ------------------------------------------------------------------------------------------------
-- Everything the « À faire » tab shows, in one read (tickets: open ones, then those waiting for the member).
create or replace function public.admin_todo()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_individuals integer;
begin
  perform private.admin_guard();
  -- Individuals above the limits not contacted yet.
  select count(*) into v_individuals
  from jsonb_array_elements(coalesce(public.admin_individual_watch() -> 'rows', '[]'::jsonb)) r
  where r ->> 'contacted_at' is null;
  return jsonb_build_object(
    'alerts', coalesce((select jsonb_agg(jsonb_build_object(
        'id', a.id, 'kind', a.kind, 'member_id', a.member_id, 'data', a.data, 'note', a.note, 'created_at', a.created_at,
        'handle', coalesce(a.data ->> 'handle', p.handle)) order by a.created_at desc)
      from private.admin_alerts a left join public.profiles p on p.id = a.member_id where a.status = 'open'), '[]'::jsonb),
    'checks', jsonb_build_object(
      'documents', (select count(*) from public.sitter_documents d where d.status = 'pending' and d.replaced_at is null and not d.purge_now),
      'individuals', v_individuals),
    'tickets', coalesce((select jsonb_agg(jsonb_build_object(
        'id', t.id, 'number', t.number, 'kind', t.kind, 'status', t.status, 'handle', p.handle, 'role', p.role,
        'mission_start', m.start_date, 'excerpt', left(t.body, 140), 'has_screenshot', t.screenshot_path is not null,
        'include_chat', t.include_chat, 'created_at', t.created_at, 'updated_at', t.updated_at,
        'flags', t.facts -> 'flags') order by t.status = 'answered', t.updated_at desc)
      from public.support_tickets t join public.profiles p on p.id = t.member_id
      left join public.missions m on m.id = t.mission_id where t.status <> 'closed'), '[]'::jsonb),
    'answered', (select count(*) from public.support_tickets where status = 'answered'),
    'bugs', coalesce((select jsonb_agg(jsonb_build_object(
        'fingerprint', e.fingerprint, 'message', e.message, 'screen', e.screen, 'app_version', e.app_version,
        'platform', e.platform, 'hits', e.hits, 'first_at', e.first_at, 'last_at', e.last_at,
        'members', (select count(distinct h.member_id) from private.client_error_hits h where h.fingerprint = e.fingerprint)) order by e.last_at desc)
      from private.client_errors e where e.status = 'open'), '[]'::jsonb),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'title', k.title, 'due_on', k.due_on, 'done_at', k.done_at)
        order by k.done_at is not null, k.due_on nulls last, k.id)
      from private.admin_tasks k where k.done_at is null or k.done_at > now() - interval '7 days'), '[]'::jsonb));
end;
$$;
revoke all on function public.admin_todo() from public, anon;
grant execute on function public.admin_todo() to authenticated;

create or replace function public.admin_resolve_alert(p_id bigint, p_status text, p_note text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.admin_guard();
  if p_status not in ('done', 'ignored', 'open') then raise exception 'INVALID_STATUS'; end if;
  update private.admin_alerts
  set status = p_status, note = coalesce(nullif(left(private.clean_text(p_note), 500), ''), note),
      resolved_at = case when p_status = 'open' then null else now() end
  where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
end;
$$;
revoke all on function public.admin_resolve_alert(bigint, text, text) from public, anon;
grant execute on function public.admin_resolve_alert(bigint, text, text) to authenticated;

-- One ticket for the admin: text, facts, conversation with the support, the mission's chat if the member joined it.
create or replace function public.admin_ticket(p_ticket uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  t public.support_tickets;
  m public.missions;
begin
  perform private.admin_guard();
  select * into t from public.support_tickets where id = p_ticket;
  if t.id is null then raise exception 'NOT_FOUND'; end if;
  select * into m from public.missions where id = t.mission_id;
  return jsonb_build_object(
    'id', t.id, 'number', t.number, 'kind', t.kind, 'status', t.status, 'facts', t.facts, 'admin_note', t.admin_note,
    'handle', (select handle from public.profiles where id = t.member_id),
    'role', (select role from public.profiles where id = t.member_id),
    'about_handle', (select handle from public.profiles where id = t.about_member),
    'mission_id', t.mission_id, 'mission_start', m.start_date,
    'other_handle', (select handle from public.profiles
                     where id = case when m.owner_id = t.member_id then m.sitter_id else m.owner_id end),
    'screenshot_path', t.screenshot_path, 'include_chat', t.include_chat,
    'created_at', t.created_at, 'closed_at', t.closed_at,
    'messages', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'author', s.author, 'body', s.body, 'at', s.created_at) order by s.id)
                          from public.support_messages s where s.ticket_id = t.id), '[]'::jsonb),
    'chat', case when t.include_chat and m.id is not null then coalesce((
      select jsonb_agg(jsonb_build_object('at', g.created_at, 'handle', p.handle, 'body', g.body, 'file', g.attachment_name) order by g.created_at)
      from (select * from public.messages where mission_id = m.id order by created_at desc limit 200) g
      join public.profiles p on p.id = g.sender_id), '[]'::jsonb) else null end);
end;
$$;
revoke all on function public.admin_ticket(uuid) from public, anon;
grant execute on function public.admin_ticket(uuid) to authenticated;

-- The support's reply (the Edge Function support-reply calls it with the admin's session, then sends the e-mail).
create or replace function public.admin_reply_ticket(p_ticket uuid, p_body text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_body text := left(private.clean_text(p_body, true), 2000);
  t public.support_tickets;
begin
  perform private.admin_guard();
  if coalesce(v_body, '') = '' then raise exception 'TEXT_REQUIRED'; end if;
  select * into t from public.support_tickets where id = p_ticket for update;
  if t.id is null then raise exception 'NOT_FOUND'; end if;
  if t.status = 'closed' then raise exception 'TICKET_CLOSED'; end if;
  insert into public.support_messages (ticket_id, author, body) values (t.id, 'support', v_body);
  update public.support_tickets set status = 'answered', last_support_at = now(), updated_at = now() where id = t.id;
  return jsonb_build_object('id', t.id, 'number', t.number, 'member_id', t.member_id, 'kind', t.kind);
end;
$$;
revoke all on function public.admin_reply_ticket(uuid, text) from public, anon;
grant execute on function public.admin_reply_ticket(uuid, text) to authenticated;

create or replace function public.admin_close_ticket(p_ticket uuid, p_note text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.admin_guard();
  update public.support_tickets
  set status = 'closed', closed_at = now(), updated_at = now(),
      admin_note = coalesce(nullif(left(private.clean_text(p_note, true), 1000), ''), admin_note)
  where id = p_ticket and status <> 'closed';
  if not found then raise exception 'NOT_FOUND'; end if;
end;
$$;
revoke all on function public.admin_close_ticket(uuid, text) from public, anon;
grant execute on function public.admin_close_ticket(uuid, text) to authenticated;

create or replace function public.admin_note_ticket(p_ticket uuid, p_note text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.admin_guard();
  update public.support_tickets set admin_note = nullif(left(private.clean_text(p_note, true), 1000), '') where id = p_ticket;
  if not found then raise exception 'NOT_FOUND'; end if;
end;
$$;
revoke all on function public.admin_note_ticket(uuid, text) from public, anon;
grant execute on function public.admin_note_ticket(uuid, text) to authenticated;

create or replace function public.admin_fix_error(p_fingerprint text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.admin_guard();
  update private.client_errors set status = 'fixed', fixed_at = now() where fingerprint = p_fingerprint;
  if not found then raise exception 'NOT_FOUND'; end if;
end;
$$;
revoke all on function public.admin_fix_error(text) from public, anon;
grant execute on function public.admin_fix_error(text) to authenticated;

create or replace function public.admin_add_task(p_title text, p_due date default null)
returns bigint
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_title text := left(private.clean_text(p_title), 200);
  v_id bigint;
begin
  perform private.admin_guard();
  if coalesce(v_title, '') = '' then raise exception 'TEXT_REQUIRED'; end if;
  insert into private.admin_tasks (title, due_on) values (v_title, p_due) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.admin_add_task(text, date) from public, anon;
grant execute on function public.admin_add_task(text, date) to authenticated;

create or replace function public.admin_set_task(p_id bigint, p_done boolean default null, p_delete boolean default false)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.admin_guard();
  if p_delete then
    delete from private.admin_tasks where id = p_id;
  else
    update private.admin_tasks set done_at = case when p_done then now() else null end where id = p_id;
  end if;
  if not found then raise exception 'NOT_FOUND'; end if;
end;
$$;
revoke all on function public.admin_set_task(bigint, boolean, boolean) from public, anon;
grant execute on function public.admin_set_task(bigint, boolean, boolean) to authenticated;

-- ---- For the Edge Functions (service role) --------------------------------------------------------------------------
-- The e-mail telling the member a reply waits (never the reply itself).
create or replace function public.support_reply_email_details(p_ticket uuid)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select jsonb_build_object('number', t.number, 'kind', t.kind, 'member_id', t.member_id, 'first_name', p.first_name,
                            'language', p.language, 'country', p.country, 'deleted', p.deleted_at is not null,
                            'email', u.email)
  from public.support_tickets t join public.profiles p on p.id = t.member_id
  left join auth.users u on u.id = t.member_id
  where t.id = p_ticket;
$$;
revoke all on function public.support_reply_email_details(uuid) from public, anon, authenticated;
grant execute on function public.support_reply_email_details(uuid) to service_role;

-- Screenshots to erase (purge-stories, every hour): 90 days old, or the account closed.
create or replace function public.support_files_to_purge(p_limit integer default 200)
returns table (id uuid, storage_path text)
language sql
volatile
security definer
set search_path = ''
as $$
  select t.id, t.screenshot_path from public.support_tickets t join public.profiles p on p.id = t.member_id
  where t.screenshot_path is not null and (t.created_at < now() - interval '90 days' or p.deleted_at is not null)
  order by t.created_at
  limit least(greatest(p_limit, 1), 500);
$$;
revoke all on function public.support_files_to_purge(integer) from public, anon, authenticated;
grant execute on function public.support_files_to_purge(integer) to service_role;

create or replace function public.support_files_purged(p_ids uuid[])
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare v_n integer;
begin
  update public.support_tickets set screenshot_path = null where id = any (p_ids);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.support_files_purged(uuid[]) from public, anon, authenticated;
grant execute on function public.support_files_purged(uuid[]) to service_role;

-- Old error hits go after 30 days (the grouped errors stay).
create or replace function private.purge_error_hits()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.client_error_hits where at < now() - interval '30 days';
$$;
revoke execute on function private.purge_error_hits() from anon, public, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('admin-gifts-ending', '13 6 * * *', 'select private.alert_gifts_ending()');
    perform cron.schedule('purge-error-hits', '29 3 * * *', 'select private.purge_error_hits()');
  end if;
end $$;
