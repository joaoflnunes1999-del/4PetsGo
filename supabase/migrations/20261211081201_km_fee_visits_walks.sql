-- Travel fee for home visits and dog walks (founder's decision of 10/12/2026: the Pet Sitter travels to the Owner).
-- Round trip between the Owner's zone (member_areas, rounded to 0.01°) and the Pet Sitter's public position,
-- × km rate of the country × days (one visit a day, or the number of walks). Fixed when the request reaches the
-- Pet Sitter (negotiation_threads.km_fee_cents), then added to the mission's price when the price is agreed: fees,
-- commission, refunds and prorata treat it like the price of the service ("comme le prix de la garde").
-- No Owner zone or no Pet Sitter position: no fee.

alter table public.negotiation_threads
  add column km_fee_cents integer not null default 0 check (km_fee_cents >= 0);
alter table public.missions
  add column km_fee_cents integer not null default 0 check (km_fee_cents >= 0);

create or replace function private.km_fee_for(p_request_id text, p_sitter_id uuid)
returns integer
language plpgsql
stable
set search_path = ''
as $$
declare
  v_req public.booking_requests;
  v_owner record;
  v_sitter record;
  v_rate integer;
begin
  select * into v_req from public.booking_requests where id = p_request_id;
  if v_req.id is null or v_req.service not in ('homeVisits', 'dogWalking') then
    return 0;
  end if;
  select * into v_owner from private.member_point(v_req.owner_id);
  select lat, lng into v_sitter from public.sitter_profiles where id = p_sitter_id;
  select km_rate_cents into v_rate from public.pricing_config where country = v_req.country;
  if v_owner.lat is null or v_owner.lng is null or v_sitter.lat is null or v_sitter.lng is null or v_rate is null then
    return 0;
  end if;
  return round(private.distance_km(v_owner.lat, v_owner.lng, v_sitter.lat, v_sitter.lng) * 2 * v_rate)::integer
         * greatest(v_req.days, 1);
end $$;

create or replace function private.thread_km_fee()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.km_fee_cents := private.km_fee_for(new.request_id, new.sitter_id);
  return new;
end $$;

drop trigger if exists a20_km_fee on public.negotiation_threads;
create trigger a20_km_fee before insert on public.negotiation_threads
  for each row execute function private.thread_km_fee();

-- The fee can never be rewritten by a member: it stays what the server computed.
create or replace function private.thread_km_fee_fixed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.km_fee_cents := old.km_fee_cents;
  return new;
end $$;

drop trigger if exists a20_km_fee_fixed on public.negotiation_threads;
create trigger a20_km_fee_fixed before update on public.negotiation_threads
  for each row execute function private.thread_km_fee_fixed();

create or replace function private.mission_km_fee()
returns trigger
language plpgsql
set search_path = ''
as $$
declare v_km integer;
begin
  select km_fee_cents into v_km from public.negotiation_threads
    where request_id = new.request_id and sitter_id = new.sitter_id;
  new.km_fee_cents := coalesce(v_km, 0);
  new.price_cents := new.price_cents + new.km_fee_cents;
  return new;
end $$;

drop trigger if exists a06_km_fee on public.missions;
create trigger a06_km_fee before insert on public.missions
  for each row execute function private.mission_km_fee();

revoke all on function private.km_fee_for(text, uuid) from public;
