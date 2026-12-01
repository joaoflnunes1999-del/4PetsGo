-- Security hardening (founder's request, 03/12/2026):
--   1. every text a member writes is sanitized by the database itself (the app cleans too, but the
--      server is the guarantee);
--   2. every write to the database (Data API) is rate limited per member and per IP address, with
--      stricter limits on the sensitive actions;
--   3. calls to paid external APIs (from Edge Functions only) go through a per-member rate limit and
--      usage budget, plus a global monthly budget per API.

------------------------------------------------------------------------------------------------------
-- 1. Sanitization
------------------------------------------------------------------------------------------------------

-- Cleans one piece of member text: Unicode NFC, line breaks unified, control characters and invisible
-- or direction-override characters removed (they hide or reverse text), markup tags removed, spaces
-- collapsed, trimmed. Single-line fields also lose their line breaks. Lengths stay enforced by the
-- tables' own check constraints (never silently truncated).
create or replace function private.clean_text(p text, p_multiline boolean default false)
returns text
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  v text := p;
begin
  if v is null then
    return null;
  end if;
  v := normalize(v, nfc);
  v := replace(replace(v, e'\r\n', e'\n'), e'\r', e'\n');
  -- Tabs and the exotic spaces become plain spaces.
  v := regexp_replace(v, '[\u0009\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]', ' ', 'g');
  -- C0/C1 controls (except the line break), DEL, zero-width and bidirectional override characters, BOM.
  v := regexp_replace(v, '[\u0001-\u0008\u000B-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]', '', 'g');
  -- Markup tags (<b>, </script>, <img …>) — "<3" or "2 < 5" are kept.
  v := regexp_replace(v, '</?[A-Za-z][^<>]*>', '', 'g');
  if p_multiline then
    v := regexp_replace(v, ' +\n', e'\n', 'g');
    v := regexp_replace(v, '\n{3,}', e'\n\n', 'g');
    v := regexp_replace(v, ' {2,}', ' ', 'g');
  else
    v := regexp_replace(v, '\s+', ' ', 'g');
  end if;
  return btrim(v, e' \n');
end;
$$;

-- Same cleaning for every string (and key) inside a JSON document (personality, routine, home, …).
create or replace function private.clean_jsonb(p jsonb)
returns jsonb
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
begin
  if p is null then
    return null;
  end if;
  case jsonb_typeof(p)
    when 'string' then
      return to_jsonb(private.clean_text(p #>> '{}', true));
    when 'array' then
      return coalesce(
        (select jsonb_agg(private.clean_jsonb(e) order by i) from jsonb_array_elements(p) with ordinality as t (e, i)),
        '[]'::jsonb);
    when 'object' then
      return coalesce(
        (select jsonb_object_agg(private.clean_text(k), private.clean_jsonb(v)) from jsonb_each(p) as t (k, v)),
        '{}'::jsonb);
    else
      return p;
  end case;
end;
$$;

-- A storage object key written by a member: relative, no "..", no empty segment, safe characters only.
create or replace function private.is_safe_path(p text)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select p is null
    or (p ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{0,254}$' and position('..' in p) = 0 and position('//' in p) = 0);
$$;

-- Generic BEFORE INSERT/UPDATE trigger: each argument is "column:mode", mode = line | multi | json.
create or replace function private.sanitize_row()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  spec text;
  col text;
  mode text;
  row_json jsonb := to_jsonb(new);
  patch jsonb := '{}'::jsonb;
begin
  foreach spec in array tg_argv loop
    col := split_part(spec, ':', 1);
    mode := split_part(spec, ':', 2);
    if row_json ? col and jsonb_typeof(row_json -> col) <> 'null' then
      if mode = 'json' then
        if octet_length((row_json -> col)::text) > 20000 then
          raise exception 'INPUT_TOO_LARGE' using errcode = '22001';
        end if;
        patch := patch || jsonb_build_object(col, private.clean_jsonb(row_json -> col));
      else
        patch := patch || jsonb_build_object(col, private.clean_text(row_json ->> col, mode = 'multi'));
      end if;
    end if;
  end loop;
  return jsonb_populate_record(new, patch);
end;
$$;

-- "a00_" so sanitization runs before the tables' other BEFORE triggers (handles, age checks, …).
create trigger a00_sanitize before insert or update on public.profiles
  for each row execute function private.sanitize_row('first_name:line');
create trigger a00_sanitize before insert or update on public.sitter_profiles
  for each row execute function private.sanitize_row('bio:multi', 'home:json');
create trigger a00_sanitize before insert or update on public.pets
  for each row execute function private.sanitize_row('name:line', 'bio:multi', 'personality:json', 'routine:json');
create trigger a00_sanitize before insert or update on public.pet_care
  for each row execute function private.sanitize_row('vet_name:line', 'vet_phone:line', 'vet_address:multi', 'microchip:line', 'medications:json');
create trigger a00_sanitize before insert or update on public.pet_photos
  for each row execute function private.sanitize_row('caption:line');
create trigger a00_sanitize before insert or update on public.booking_requests
  for each row execute function private.sanitize_row('note:multi');
create trigger a00_sanitize before insert or update on public.offers
  for each row execute function private.sanitize_row('message:multi');
create trigger a00_sanitize before insert on public.messages
  for each row execute function private.sanitize_row('body:multi', 'attachment_name:line');
create trigger a00_sanitize before insert or update on public.mission_events
  for each row execute function private.sanitize_row('payload:json');
create trigger a00_sanitize before insert or update on public.first_night_reports
  for each row execute function private.sanitize_row('comment:multi');
create trigger a00_sanitize before insert or update on public.reviews
  for each row execute function private.sanitize_row('comment:multi');
create trigger a00_sanitize before insert or update on public.personal_details
  for each row execute function private.sanitize_row('last_name:line');

-- File keys and types written by members.
alter table public.profiles add constraint profiles_avatar_path_safe check (private.is_safe_path(avatar_path));
alter table public.pet_photos add constraint pet_photos_storage_path_safe check (private.is_safe_path(storage_path));
alter table public.messages add constraint messages_attachment_path_safe check (private.is_safe_path(attachment_path));
alter table public.messages add constraint messages_attachment_mime_format
  check (attachment_mime is null or attachment_mime ~ '^[a-z]+/[a-z0-9.+-]{1,100}$');
alter table public.first_night_reports add constraint first_night_photo_path_safe check (private.is_safe_path(photo_path));
-- A first name or a pet name made only of removed characters is refused, like an empty one.
alter table public.profiles add constraint profiles_first_name_not_blank check (btrim(first_name) <> '');
alter table public.pets add constraint pets_name_not_blank check (btrim(name) <> '');

------------------------------------------------------------------------------------------------------
-- 2. Rate limiting
------------------------------------------------------------------------------------------------------

-- Fixed-window counters, one row per (key, bucket, window). Never exposed through the API.
create table private.rate_counters (
  key text not null,
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (key, bucket, window_start)
);
create index rate_counters_window_idx on private.rate_counters (window_start);

-- Limits, editable without a migration (bucket → max hits per window).
create table private.rate_limit_rules (
  bucket text primary key,
  max_hits integer not null check (max_hits > 0),
  window_seconds integer not null check (window_seconds between 1 and 86400)
);
insert into private.rate_limit_rules (bucket, max_hits, window_seconds) values
  -- Every write through the Data API (insert, update, delete, RPC).
  ('api_write_user', 120, 60),
  ('api_write_ip', 300, 60),
  ('api_write_anon_ip', 60, 60),
  -- Sensitive actions.
  ('handle_check', 30, 60),
  ('create_request', 20, 3600),
  ('offer', 60, 3600),
  ('message', 30, 60),
  ('message_day', 1000, 86400),
  ('code_entry', 10, 3600),
  ('pet_create', 20, 86400),
  ('pet_photo', 60, 3600),
  ('payout', 5, 3600);

-- The client's address as seen by the API gateway (first X-Forwarded-For hop), or 'unknown'.
create or replace function private.request_ip()
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    nullif(btrim(split_part(coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json ->> 'x-forwarded-for', ',', 1)), ''),
    'unknown');
$$;

-- Counts one hit for (bucket, key) and refuses it with HTTP 429 once the bucket's limit is reached.
create or replace function private.hit(p_bucket text, p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rule private.rate_limit_rules;
  v_window timestamptz;
  v_hits integer;
begin
  select * into rule from private.rate_limit_rules where bucket = p_bucket;
  if not found or p_key is null then
    return;
  end if;
  v_window := to_timestamp(floor(extract(epoch from now()) / rule.window_seconds) * rule.window_seconds);
  insert into private.rate_counters as c (key, bucket, window_start, hits)
  values (p_key, p_bucket, v_window, 1)
  on conflict (key, bucket, window_start) do update set hits = c.hits + 1
  returning hits into v_hits;
  if v_hits > rule.max_hits then
    raise sqlstate 'PGRST' using
      message = json_build_object(
        'code', 'RATE_LIMITED',
        'message', 'Trop de requêtes. Réessayez dans un instant.',
        'details', p_bucket)::text,
      detail = json_build_object(
        'status', 429,
        'headers', json_build_object(
          'Retry-After', ceil(extract(epoch from v_window + make_interval(secs => rule.window_seconds) - now()))::int::text))::text;
  end if;
end;
$$;

-- The member's own key, or nothing for the server (service role, cron), which is never limited.
create or replace function private.hit_member(p_bucket text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    perform private.hit(p_bucket, auth.uid()::text);
  end if;
end;
$$;

-- Runs before every Data API request (pgrst.db_pre_request). Reads (GET/HEAD) run in read-only
-- transactions on Supabase and cannot be counted here; they are bounded by RLS, the API's row limit
-- and the app's own throttle. Every write and RPC is counted per member and per IP address.
create or replace function public.check_request()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_method text := current_setting('request.method', true);
  v_ip text := private.request_ip();
begin
  if v_method is null or v_method in ('GET', 'HEAD', 'OPTIONS') then
    return;
  end if;
  if coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::json ->> 'role' = 'service_role' then
    return;
  end if;
  if auth.uid() is not null then
    perform private.hit('api_write_user', auth.uid()::text);
    perform private.hit('api_write_ip', v_ip);
  else
    perform private.hit('api_write_anon_ip', v_ip);
  end if;
end;
$$;
revoke all on function public.check_request() from public;
grant execute on function public.check_request() to anon, authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticator') then
    alter role authenticator set pgrst.db_pre_request = 'public.check_request';
    notify pgrst, 'reload config';
  end if;
end;
$$;

-- Insert limits on the tables members write to directly: trigger argument = bucket(s).
create or replace function private.limit_member_inserts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  b text;
begin
  foreach b in array tg_argv loop
    perform private.hit_member(b);
  end loop;
  return new;
end;
$$;
create trigger a01_rate_limit before insert on public.messages
  for each row execute function private.limit_member_inserts('message', 'message_day');
create trigger a01_rate_limit before insert on public.pets
  for each row execute function private.limit_member_inserts('pet_create');
create trigger a01_rate_limit before insert on public.pet_photos
  for each row execute function private.limit_member_inserts('pet_photo');
create trigger a01_rate_limit before insert on public.booking_requests
  for each row execute function private.limit_member_inserts('create_request');
create trigger a01_rate_limit before insert on public.offers
  for each row execute function private.limit_member_inserts('offer');
create trigger a01_rate_limit before insert on public.payouts
  for each row execute function private.limit_member_inserts('payout');

-- Codes: on top of the 5 tries per code, a member cannot hammer the code functions.
create or replace function private.limit_code_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.hit_member('code_entry');
  return new;
end;
$$;
-- Wrong codes increase the attempt counters: each one also counts against the member's hourly limit.
create trigger a01_rate_limit before update of dropoff_attempts, pickup_attempts on public.mission_codes
  for each row
  when (new.dropoff_attempts > old.dropoff_attempts or new.pickup_attempts > old.pickup_attempts)
  execute function private.limit_code_entry();

-- Username availability is public (before the account exists): limited per IP address. It becomes
-- volatile so the API runs it in a read-write transaction where the hit can be counted.
create or replace function public.handle_available(p_handle text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.hit('handle_check', coalesce(auth.uid()::text, 'ip:' || private.request_ip()));
  return p_handle ~ '^[A-Za-z][A-Za-z0-9]{2,23}$'
    and not exists (select 1 from public.profiles where lower(handle) = lower(p_handle));
end;
$$;
revoke all on function public.handle_available(text) from public;
grant execute on function public.handle_available(text) to anon, authenticated;


------------------------------------------------------------------------------------------------------
-- 3. External API budgets (Stripe, Resend, … called from Edge Functions with the service role)
------------------------------------------------------------------------------------------------------

create table private.api_budgets (
  api text primary key,
  per_member_per_minute integer not null check (per_member_per_minute > 0),
  per_member_per_day integer not null check (per_member_per_day > 0),
  global_per_month bigint not null check (global_per_month > 0),
  enabled boolean not null default true
);
insert into private.api_budgets (api, per_member_per_minute, per_member_per_day, global_per_month) values
  ('stripe', 10, 100, 200000),
  ('resend', 3, 20, 3000),
  ('push', 20, 200, 500000),
  ('geocoding', 10, 200, 100000);

-- Units used per API, per member (or the global row with member = null), per day.
create table private.api_usage (
  api text not null references private.api_budgets (api),
  member_id uuid,
  day date not null default current_date,
  units bigint not null default 0
);
create unique index api_usage_key on private.api_usage (api, coalesce(member_id, '00000000-0000-0000-0000-000000000000'::uuid), day);

-- Called by Edge Functions (service role only) BEFORE each external call. Refuses with 429 when the
-- member goes too fast or over their daily budget, and with 503 when the API's monthly budget is spent.
create or replace function public.consume_api_budget(p_api text, p_member uuid, p_units integer default 1)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b private.api_budgets;
  v_member_day bigint;
  v_month bigint;
begin
  if p_units is null or p_units < 1 or p_units > 1000 then
    raise exception 'INVALID_UNITS';
  end if;
  select * into b from private.api_budgets where api = p_api and enabled;
  if not found then
    raise sqlstate 'PGRST' using
      message = json_build_object('code', 'API_DISABLED', 'message', 'Service momentanément indisponible.')::text,
      detail = json_build_object('status', 503)::text;
  end if;

  select coalesce(sum(units), 0) into v_month from private.api_usage
  where api = p_api and member_id is null and day >= date_trunc('month', current_date)::date;
  if v_month + p_units > b.global_per_month then
    raise sqlstate 'PGRST' using
      message = json_build_object('code', 'API_BUDGET_EXHAUSTED', 'message', 'Service momentanément indisponible.', 'details', p_api)::text,
      detail = json_build_object('status', 503)::text;
  end if;

  if p_member is not null then
    -- Per-minute burst limit, through the generic counters (rule created on the fly from the budget).
    insert into private.rate_limit_rules (bucket, max_hits, window_seconds)
    values ('api:' || p_api, b.per_member_per_minute, 60)
    on conflict (bucket) do update set max_hits = excluded.max_hits;
    perform private.hit('api:' || p_api, p_member::text);

    insert into private.api_usage as u (api, member_id, day, units) values (p_api, p_member, current_date, p_units)
    on conflict (api, coalesce(member_id, '00000000-0000-0000-0000-000000000000'::uuid), day)
    do update set units = u.units + excluded.units
    returning units into v_member_day;
    if v_member_day > b.per_member_per_day then
      raise sqlstate 'PGRST' using
        message = json_build_object('code', 'API_DAILY_LIMIT', 'message', 'Limite quotidienne atteinte. Réessayez demain.', 'details', p_api)::text,
        detail = json_build_object('status', 429)::text;
    end if;
  end if;

  insert into private.api_usage as u (api, member_id, day, units) values (p_api, null, current_date, p_units)
  on conflict (api, coalesce(member_id, '00000000-0000-0000-0000-000000000000'::uuid), day)
  do update set units = u.units + excluded.units;

  return jsonb_build_object('api', p_api, 'member_day_units', v_member_day, 'month_units', v_month + p_units);
end;
$$;
revoke all on function public.consume_api_budget(text, uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_api_budget(text, uuid, integer) to service_role;

-- Old counters are purged every hour (pg_cron on Supabase; skipped where it is not installed).
create or replace function private.purge_rate_counters()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.rate_counters where window_start < now() - interval '2 days';
  delete from private.api_usage where day < current_date - 400;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('purge-rate-counters', '41 * * * *', 'select private.purge_rate_counters()');
  end if;
end;
$$;
