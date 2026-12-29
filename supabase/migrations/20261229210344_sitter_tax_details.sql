-- Informations fiscales (DAC7; founder's decisions of 29/12/2026, approved mock-up): a Pet Sitter living in the
-- European Union gives their tax identification number before their first payout, so that 4PetsGo can report each
-- year what it paid them. The Edge Function verify-business checks it with the European Commission (TIN on Europa)
-- and records it here; nobody else reads it (never shown to Owners). A verified professional's business number serves
-- as tax number. Outside the EU (Switzerland, Liechtenstein, Norway, United Kingdom, Monaco): nothing asked
-- (⚠️ à valider). Kept when the account is closed: the reports must be kept (⚠️ à valider, retention period).

create table public.sitter_tax (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  country text not null check (country ~ '^[A-Z]{2}$'),
  tin text not null check (tin ~ '^[0-9A-Z]{5,20}$'),
  checked_at timestamptz not null default clock_timestamp()
);

alter table public.sitter_tax enable row level security;
create policy sitter_tax_read_self on public.sitter_tax for select to authenticated using (profile_id = (select auth.uid()));
grant select on public.sitter_tax to authenticated;

create or replace function private.eu_country(p_country text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_country = any (array['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU',
    'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK']);
$$;

-- verify-business records a number the European Commission found valid (service role only).
create or replace function public.tax_record(p_profile uuid, p_country text, p_tin text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = p_profile and role = 'sitter') then
    raise exception 'SITTERS_ONLY';
  end if;
  if not private.eu_country(p_country) then
    raise exception 'TAX_NOT_REQUIRED';
  end if;
  insert into public.sitter_tax as t (profile_id, country, tin, checked_at)
  values (p_profile, p_country, p_tin, clock_timestamp())
  on conflict (profile_id) do update set country = excluded.country, tin = excluded.tin, checked_at = excluded.checked_at;
end;
$$;

revoke all on function public.tax_record(uuid, text, text) from public, anon, authenticated;
grant execute on function public.tax_record(uuid, text, text) to service_role;

-- Can this Pet Sitter be paid? Living outside the EU, a verified business, or a tax number of their country of
-- residence. Asked by stripe-connect before opening Stripe's payout set-up (service role only).
create or replace function public.tax_info_ok(p_profile uuid)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  select coalesce((
    select not private.eu_country(p.country)
      or exists (select 1 from public.sitter_profiles s where s.id = p.id and s.business_verified_at is not null)
      or exists (select 1 from public.sitter_tax t where t.profile_id = p.id and t.country = p.country)
    from public.profiles p where p.id = p_profile
  ), false);
$$;

revoke all on function public.tax_info_ok(uuid) from public, anon, authenticated;
grant execute on function public.tax_info_ok(uuid) to service_role;
