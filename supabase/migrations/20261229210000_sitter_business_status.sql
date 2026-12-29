-- Statut du Pet Sitter (founder's decisions of 29/12/2026): particulier or professionnel. The badge « Professionnel
-- vérifié » comes only from an official register (SIRET in France, IDE in Switzerland, the VAT number in VIES for the
-- other EU countries), checked by the Edge Function verify-business, which records the result here. The member chooses their status; never the verification.

alter table public.sitter_profiles
  add column sitter_status text not null default 'individual' check (sitter_status in ('individual', 'professional')),
  add column business_verified_at timestamptz;

-- The business behind a professional: read by its Pet Sitter only, written by the server only.
create table public.sitter_business (
  profile_id uuid primary key references public.sitter_profiles (id) on delete cascade,
  -- FR: SIRET; CH: IDE (Liechtenstein too); another EU country: its VAT number without the prefix (VIES).
  country text not null check (country ~ '^[A-Z]{2}$'),
  number text not null check (
    (country = 'FR' and number ~ '^[0-9]{14}$')
    or (country = 'CH' and number ~ '^[0-9]{9}$')
    or (country not in ('FR', 'CH') and number ~ '^[0-9A-Z+*]{2,12}$')
  ),
  name text not null default '' check (char_length(name) <= 200),
  city text not null default '' check (char_length(city) <= 120),
  verified boolean not null default false,
  failure text check (failure in ('NOT_FOUND', 'INACTIVE', 'NAME_MISMATCH', 'BUSINESS_TAKEN')),
  checked_at timestamptz not null default clock_timestamp()
);
-- One verified Pet Sitter per business number.
create unique index sitter_business_verified_number on public.sitter_business (country, number) where verified;

alter table public.sitter_business enable row level security;
create policy sitter_business_read_self on public.sitter_business for select to authenticated using (profile_id = (select auth.uid()));
grant select on public.sitter_business to authenticated;

-- The verification date is the server's: a member's write keeps the stored one.
create or replace function private.protect_sitter_server_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_server() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.paw_points := 0;
    new.completed_missions := 0;
    new.rating := null;
    new.review_count := 0;
    new.identity_verified := false;
    new.pro_until := null;
    new.business_verified_at := null;
  else
    new.paw_points := old.paw_points;
    new.completed_missions := old.completed_missions;
    new.rating := old.rating;
    new.review_count := old.review_count;
    new.identity_verified := old.identity_verified;
    new.pro_until := old.pro_until;
    new.business_verified_at := old.business_verified_at;
  end if;
  return new;
end;
$$;

-- Back to particulier: the badge goes, and the business is forgotten (runs after the protection trigger).
create or replace function private.business_follows_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sitter_status <> 'professional' then
    new.business_verified_at := null;
    if tg_op = 'UPDATE' and old.sitter_status = 'professional' then
      delete from public.sitter_business where profile_id = new.id;
    end if;
  end if;
  return new;
end;
$$;

create trigger z05_business_status
  before insert or update on public.sitter_profiles
  for each row execute function private.business_follows_status();

-- verify-business records each check (service role only). A verified number makes the Pet Sitter professionnel.
create or replace function public.business_check_record(
  p_profile uuid, p_country text, p_number text, p_name text, p_city text, p_failure text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_failure text := p_failure;
begin
  if not exists (select 1 from public.sitter_profiles where id = p_profile) then
    raise exception 'SITTER_NOT_FOUND';
  end if;
  if v_failure is null and exists (
    select 1 from public.sitter_business
    where country = p_country and number = p_number and verified and profile_id <> p_profile
  ) then
    v_failure := 'BUSINESS_TAKEN';
  end if;
  insert into public.sitter_business as b (profile_id, country, number, name, city, verified, failure, checked_at)
  values (p_profile, p_country, p_number, left(coalesce(p_name, ''), 200), left(coalesce(p_city, ''), 120),
          v_failure is null, v_failure, clock_timestamp())
  on conflict (profile_id) do update set
    country = excluded.country, number = excluded.number, name = excluded.name, city = excluded.city,
    verified = excluded.verified, failure = excluded.failure, checked_at = excluded.checked_at;
  update public.sitter_profiles
  set sitter_status = 'professional',
      business_verified_at = case when v_failure is null then clock_timestamp() else null end
  where id = p_profile;
  return jsonb_build_object('verified', v_failure is null, 'failure', v_failure);
end;
$$;

revoke all on function public.business_check_record(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.business_check_record(uuid, text, text, text, text, text) to service_role;

-- The registers are free but must not be hammered: a budget of its own, and a limit per IP address for the lookup
-- made during the sign-up (no account yet).
insert into private.api_budgets (api, per_member_per_minute, per_member_per_day, global_per_month)
values ('registry', 6, 30, 30000)
on conflict (api) do nothing;
insert into private.rate_limit_rules (bucket, max_hits, window_seconds) values ('registry_ip', 20, 3600)
on conflict (bucket) do nothing;

create or replace function public.registry_lookup_allowed(p_ip text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.hit('registry_ip', left(coalesce(nullif(p_ip, ''), 'unknown'), 64));
  perform public.consume_api_budget('registry', null, 1);
end;
$$;

revoke all on function public.registry_lookup_allowed(text) from public, anon, authenticated;
grant execute on function public.registry_lookup_allowed(text) to service_role;
