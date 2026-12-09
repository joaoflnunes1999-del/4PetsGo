-- 4PetsGo — the exact address of each member, private (founder's request of 09/12/2026). Once a mission is confirmed,
-- each party receives the other's address (calendar event, confirmation e-mail): the Owner knows where to drop the
-- pet off, the Pet Sitter where to visit or walk. Until then nobody but the member reads it: the public area of a
-- Pet Sitter and the feed zone stay rounded to 0.01°.
--  * Table `member_addresses`: read and written by the member only (sanitized, rate limited), removed when the
--    account is closed.
--  * When `private.app_settings.address_required` is true (the project; false locally, in the demo and in the older
--    tests, like `payments_required`): a Pet Sitter needs an address to make an offer or accept one
--    (`ADDRESS_REQUIRED`), and the Owner to pay (`stripe_checkout_quote`: `ADDRESS_REQUIRED`, or
--    `SITTER_ADDRESS_MISSING` if the Pet Sitter has none).
--  * `mission_address(mission)`: the other party's address, only for a confirmed or ongoing mission.

create table public.member_addresses (
  member_id uuid primary key references public.profiles (id) on delete cascade,
  street text not null check (char_length(street) between 3 and 120),
  postal_code text not null check (char_length(postal_code) between 3 and 10),
  town text not null check (char_length(town) between 1 and 80),
  country text not null check (country ~ '^[A-Z]{2}$'),
  updated_at timestamptz not null default now()
);
alter table public.member_addresses enable row level security;

create policy member_addresses_read_own on public.member_addresses for select to authenticated
  using (member_id = (select auth.uid()));
create policy member_addresses_insert_own on public.member_addresses for insert to authenticated
  with check (member_id = (select auth.uid()));
create policy member_addresses_update_own on public.member_addresses for update to authenticated
  using (member_id = (select auth.uid())) with check (member_id = (select auth.uid()));
grant select, insert, update on public.member_addresses to authenticated;
grant all on public.member_addresses to service_role;

create trigger a00_sanitize before insert or update on public.member_addresses
  for each row execute function private.sanitize_row('street:line', 'postal_code:line', 'town:line');

create or replace function private.touch_member_address()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger a02_touch before insert or update on public.member_addresses
  for each row execute function private.touch_member_address();

insert into private.rate_limit_rules (bucket, max_hits, window_seconds) values ('member_address', 20, 3600)
on conflict (bucket) do nothing;
create trigger a01_rate_limit before insert or update on public.member_addresses
  for each row execute function private.limit_member_inserts('member_address');

-- A closed account keeps no address (personal data).
create or replace function private.drop_address_on_close()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.member_addresses where member_id = new.id;
  return new;
end $$;
create trigger z31_drop_address after update of deleted_at on public.profiles
  for each row when (new.deleted_at is not null and old.deleted_at is null)
  execute function private.drop_address_on_close();

-- The setting, and who has an address.
insert into private.app_settings (key, value) values ('address_required', 'false') on conflict (key) do nothing;

create or replace function private.address_required()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select (value #>> '{}')::boolean from private.app_settings where key = 'address_required'), false);
$$;

create or replace function private.has_address(p_member uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.member_addresses where member_id = p_member);
$$;

-- A Pet Sitter makes an offer (counter-offer) or accepts one only with an address: the Owner will receive it.
create or replace function private.offer_needs_address()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.by_party = 'sitter' and private.address_required() and not private.has_address(new.sitter_id) then
    raise exception 'ADDRESS_REQUIRED';
  end if;
  return new;
end $$;
create trigger a05_sitter_address before insert on public.offers
  for each row execute function private.offer_needs_address();

create or replace function private.mission_needs_address()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.address_required() and not private.has_address(new.sitter_id) then
    if new.sitter_id = (select auth.uid()) then raise exception 'ADDRESS_REQUIRED'; end if;
    raise exception 'SITTER_ADDRESS_MISSING';
  end if;
  return new;
end $$;
create trigger a05_sitter_address before insert on public.missions
  for each row execute function private.mission_needs_address();

-- The Owner pays only with an address (the Pet Sitter receives it once the mission is confirmed).
create or replace function public.stripe_checkout_quote(p_mission_id uuid, p_owner uuid)
returns table (
  price_cents integer, owner_fee_cents integer, amount_cents integer, currency text, country text,
  service text, start_date date, end_date date, sitter_handle text, request_id text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_r public.booking_requests;
  v_cfg public.pricing_config;
  v_fee integer;
begin
  select * into v_m from public.missions where id = p_mission_id;
  if not found or v_m.owner_id is distinct from p_owner then raise exception 'FORBIDDEN'; end if;
  if v_m.status <> 'pending_payment' then raise exception 'INVALID_STATUS'; end if;
  if exists (select 1 from public.mission_payments where mission_id = p_mission_id and status = 'paid') then
    raise exception 'ALREADY_PAID';
  end if;
  if v_m.end_date > current_date + 85 then raise exception 'PAYMENT_TOO_EARLY'; end if;
  if v_m.trial_date is not null and v_m.trial_date < current_date then raise exception 'TRIAL_DATE_PASSED'; end if;
  if private.address_required() then
    if not private.has_address(p_owner) then raise exception 'ADDRESS_REQUIRED'; end if;
    if not private.has_address(v_m.sitter_id) then raise exception 'SITTER_ADDRESS_MISSING'; end if;
  end if;
  select * into v_r from public.booking_requests where id = v_m.request_id;
  select * into v_cfg from public.pricing_config where pricing_config.country = v_r.country;
  v_fee := round(v_m.price_cents * private.owner_fee_rate_for(p_owner, v_cfg))::integer;
  return query select
    v_m.price_cents, v_fee, v_m.price_cents + v_fee,
    v_r.currency, v_r.country, v_r.service::text, v_m.start_date, v_m.end_date,
    (select p.handle from public.profiles p where p.id = v_m.sitter_id),
    v_m.request_id;
end;
$$;

-- The other party's address, for a confirmed or ongoing mission only.
create or replace function public.mission_address(p_mission_id uuid)
returns table (street text, postal_code text, town text, country text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_m public.missions;
  v_other uuid;
begin
  if v_me is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_m from public.missions where id = p_mission_id;
  if not found or v_me not in (v_m.owner_id, v_m.sitter_id) then raise exception 'FORBIDDEN'; end if;
  if v_m.status::text not in ('confirmed', 'in_progress') then raise exception 'MISSION_NOT_CONFIRMED'; end if;
  v_other := case when v_me = v_m.owner_id then v_m.sitter_id else v_m.owner_id end;
  return query select a.street, a.postal_code, a.town, a.country from public.member_addresses a where a.member_id = v_other;
end $$;
revoke execute on function public.mission_address(uuid) from anon, public;
grant execute on function public.mission_address(uuid) to authenticated;
