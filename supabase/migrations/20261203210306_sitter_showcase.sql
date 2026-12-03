-- « Ma vitrine » (4PetsGo Pro, founder's decisions of 03/12/2026): a photo gallery on the public profile and paid
-- extras (bath and vet transport per unit; medication and injections as one price for the stay). The Owner asks
-- for extras in a request and proposes a price for each (at least 1 € / CHF 1 per unit); the Pet Sitter answers
-- with two prices (the stay and each extra). offers.price_cents stays the TOTAL, so fees, commission, payment,
-- cancellation and wallet rules apply to the extras unchanged; extra_prices keeps the breakdown.

-- ---------------------------------------------------------------------------------------------------------------
-- Extras offered by the Pet Sitter (shown and requested only while Pro).
-- ---------------------------------------------------------------------------------------------------------------
alter table public.sitter_profiles
  add column extras text[] not null default '{}'
  check (extras <@ array['bath', 'vetTransport', 'medication', 'injections']::text[]);

-- 'unit': paid per unit (quantity chosen by the Owner); 'stay': one price for the whole stay.
create or replace function private.extra_kind(p_key text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_key when 'bath' then 'unit' when 'vetTransport' then 'unit' when 'medication' then 'stay' when 'injections' then 'stay' end;
$$;

-- A clean list of requested extras: [{"key": "bath", "qty": 2}, {"key": "medication", "qty": 1}].
create or replace function private.clean_extras(p_extras jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_item jsonb;
  v_key text;
  v_qty integer;
  v_out jsonb := '[]'::jsonb;
  v_seen text[] := '{}';
begin
  if p_extras is null or p_extras = 'null'::jsonb then return '[]'::jsonb; end if;
  if jsonb_typeof(p_extras) <> 'array' or jsonb_array_length(p_extras) > 4 then raise exception 'INVALID_EXTRAS'; end if;
  for v_item in select * from jsonb_array_elements(p_extras) loop
    v_key := v_item ->> 'key';
    if private.extra_kind(v_key) is null or v_key = any (v_seen) then raise exception 'INVALID_EXTRAS'; end if;
    v_qty := case when private.extra_kind(v_key) = 'stay' then 1 else coalesce((v_item ->> 'qty')::integer, 0) end;
    if v_qty not between 1 and 30 then raise exception 'INVALID_EXTRAS'; end if;
    v_seen := v_seen || v_key;
    v_out := v_out || jsonb_build_array(jsonb_build_object('key', v_key, 'qty', v_qty));
  end loop;
  return v_out;
end;
$$;

-- Total of the extras for given unit prices; every extra needs a price of at least 1 (100 cents) per unit.
create or replace function private.extras_total(p_extras jsonb, p_prices jsonb)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_item jsonb;
  v_price integer;
  v_total integer := 0;
begin
  for v_item in select * from jsonb_array_elements(coalesce(p_extras, '[]'::jsonb)) loop
    v_price := (p_prices ->> (v_item ->> 'key'))::integer;
    if v_price is null or v_price < 100 or v_price > 100000 then raise exception 'EXTRA_BELOW_MINIMUM'; end if;
    v_total := v_total + v_price * (v_item ->> 'qty')::integer;
  end loop;
  return v_total;
end;
$$;

-- Only the prices of the extras of the thread are kept.
create or replace function private.pick_prices(p_extras jsonb, p_prices jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(e ->> 'key', (p_prices ->> (e ->> 'key'))::integer), '{}'::jsonb)
  from jsonb_array_elements(coalesce(p_extras, '[]'::jsonb)) e;
$$;

alter table public.booking_requests add column extras jsonb not null default '[]';
alter table public.negotiation_threads add column extras jsonb not null default '[]';
alter table public.offers add column extra_prices jsonb not null default '{}';

-- ---------------------------------------------------------------------------------------------------------------
-- Requests and answers with extras. Same rules as before; p_proposed_cents / p_price_cents are the price of the
-- stay itself (≥ the minimum), the stored offer is that plus the extras.
-- ---------------------------------------------------------------------------------------------------------------
drop function public.create_booking_request(uuid[], text, date, integer, uuid[], integer, text);
create function public.create_booking_request(
  p_pet_ids uuid[],
  p_service text,
  p_start_date date,
  p_days integer,
  p_sitter_ids uuid[],
  p_proposed_cents integer default null,
  p_note text default null,
  p_extras jsonb default '[]',
  p_extra_prices jsonb default '{}'
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_owner public.profiles;
  v_floor integer;
  v_id text;
  v_sitter uuid;
  v_price integer;
  v_currency text;
  v_extras jsonb := private.clean_extras(p_extras);
  v_thread_extras jsonb;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_owner from public.profiles where id = v_uid;
  if v_owner.role is distinct from 'owner' then raise exception 'FORBIDDEN'; end if;
  if p_service not in ('boarding', 'homeVisits', 'dogWalking') then raise exception 'INVALID_SERVICE'; end if;
  if p_days is null or p_days not between 1 and 30 then raise exception 'INVALID_DAYS'; end if;
  if p_start_date < current_date then raise exception 'INVALID_DATE'; end if;
  if coalesce(cardinality(p_pet_ids), 0) = 0 then raise exception 'NO_PETS'; end if;
  if coalesce(cardinality(p_sitter_ids), 0) not between 1 and 10 then raise exception 'INVALID_SITTERS'; end if;
  if (select count(*) from public.pets where id = any (p_pet_ids) and owner_id = v_uid) <> cardinality(p_pet_ids) then
    raise exception 'FORBIDDEN';
  end if;
  if p_service = 'dogWalking' and exists (select 1 from public.pets where id = any (p_pet_ids) and species <> 'dog') then
    raise exception 'INVALID_PETS';
  end if;
  -- Every requested extra has the Owner's price (checked once for all, whoever offers it).
  perform private.extras_total(v_extras, p_extra_prices);

  v_floor := private.request_floor_cents(p_service, v_owner.country, p_pet_ids, p_days);
  if p_proposed_cents is not null and p_proposed_cents < v_floor then raise exception 'BELOW_MINIMUM'; end if;
  select currency into v_currency from public.pricing_config where country = v_owner.country;

  loop
    v_id := private.new_mission_code();
    begin
      insert into public.booking_requests (id, owner_id, service, start_date, days, country, currency, floor_cents, note, extras)
      values (v_id, v_uid, p_service, p_start_date, p_days, v_owner.country, v_currency, v_floor, nullif(trim(p_note), ''), v_extras);
      exit;
    exception when unique_violation then
      -- extremely rare collision: draw another code
    end;
  end loop;

  insert into public.request_pets (request_id, pet_id) select v_id, unnest(p_pet_ids);

  foreach v_sitter in array (select array_agg(distinct s) from unnest(p_sitter_ids) s) loop
    if v_sitter = v_uid then raise exception 'INVALID_SITTERS'; end if;
    if not exists (select 1 from public.sitter_services where sitter_id = v_sitter and type = p_service) then
      raise exception 'SITTER_SERVICE_UNAVAILABLE';
    end if;
    -- A Pet Sitter only gets the extras they offer, and only while Pro.
    select coalesce(jsonb_agg(e), '[]'::jsonb) into v_thread_extras
    from jsonb_array_elements(v_extras) e
    where private.is_pro(v_sitter)
      and exists (select 1 from public.sitter_profiles sp where sp.id = v_sitter and (e ->> 'key') = any (sp.extras));
    v_price := coalesce(p_proposed_cents, private.listed_price_cents(v_sitter, p_service, v_owner.country, p_pet_ids, p_days));
    v_price := greatest(v_price, v_floor);
    insert into public.negotiation_threads (request_id, sitter_id, extras) values (v_id, v_sitter, v_thread_extras);
    insert into public.offers (request_id, sitter_id, by_party, price_cents, message, expires_at, extra_prices)
    values (v_id, v_sitter, 'owner', v_price + private.extras_total(v_thread_extras, p_extra_prices), nullif(trim(p_note), ''),
            now() + interval '48 hours', private.pick_prices(v_thread_extras, p_extra_prices));
  end loop;

  return v_id;
end;
$$;

drop function public.respond_to_offer(text, uuid, text, integer, text);
create function public.respond_to_offer(
  p_request_id text,
  p_sitter_id uuid,
  p_action text,
  p_price_cents integer default null,
  p_message text default null,
  p_extra_prices jsonb default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_req public.booking_requests;
  v_thread public.negotiation_threads;
  v_offer public.offers;
  v_party text;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;

  -- Row lock serialises concurrent answers on the same request: the first acceptance wins,
  -- every later call sees status = 'locked'.
  select * into v_req from public.booking_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;

  perform private.apply_expiry(p_request_id);
  select * into v_req from public.booking_requests where id = p_request_id;
  if v_req.status = 'locked' then raise exception 'REQUEST_LOCKED'; end if;
  if v_req.status <> 'open' then raise exception 'REQUEST_CLOSED'; end if;

  if v_req.owner_id = v_uid then
    v_party := 'owner';
  elsif p_sitter_id = v_uid then
    v_party := 'sitter';
  else
    raise exception 'FORBIDDEN';
  end if;

  select * into v_thread from public.negotiation_threads
  where request_id = p_request_id and sitter_id = p_sitter_id for update;
  if not found then raise exception 'UNKNOWN_SITTER'; end if;
  if v_thread.status <> 'negotiating' then raise exception 'THREAD_CLOSED'; end if;

  select * into v_offer from public.offers
  where request_id = p_request_id and sitter_id = p_sitter_id
  order by seq desc limit 1;
  if v_offer.status <> 'pending' or v_offer.by_party = v_party then raise exception 'NOT_YOUR_TURN'; end if;

  if p_action = 'accept' then
    update public.offers set status = 'accepted' where id = v_offer.id;
    update public.negotiation_threads set status = 'agreed' where request_id = p_request_id and sitter_id = p_sitter_id;
    update public.offers set status = 'superseded'
      where request_id = p_request_id and sitter_id <> p_sitter_id and status = 'pending';
    update public.negotiation_threads set status = 'closed'
      where request_id = p_request_id and sitter_id <> p_sitter_id and status = 'negotiating';
    update public.booking_requests
      set status = 'locked', locked_sitter_id = p_sitter_id, locked_offer_id = v_offer.id, locked_at = now()
      where id = p_request_id;
    insert into public.missions (request_id, owner_id, sitter_id, offer_id, price_cents, start_date, end_date)
    values (p_request_id, v_req.owner_id, p_sitter_id, v_offer.id, v_offer.price_cents,
            v_req.start_date, v_req.start_date + (case when v_req.service = 'dogWalking' then 0 else v_req.days - 1 end));
    return 'locked';

  elsif p_action = 'decline' then
    update public.offers set status = 'declined' where id = v_offer.id;
    update public.negotiation_threads set status = 'declined' where request_id = p_request_id and sitter_id = p_sitter_id;
    update public.booking_requests r set status = 'expired'
      where r.id = p_request_id
        and not exists (select 1 from public.negotiation_threads t where t.request_id = r.id and t.status = 'negotiating');
    return 'declined';

  elsif p_action = 'counter' then
    -- p_price_cents is the price of the stay; each extra of the thread needs its own price (≥ 1 per unit).
    if p_price_cents is null or p_price_cents <= 0 then raise exception 'INVALID_PRICE'; end if;
    if p_price_cents < v_req.floor_cents then raise exception 'BELOW_MINIMUM'; end if;
    if (select count(*) from public.offers
        where request_id = p_request_id and sitter_id = p_sitter_id and by_party = v_party) >= 3 then
      raise exception 'MAX_ROUNDS';
    end if;
    update public.offers set status = 'countered' where id = v_offer.id;
    insert into public.offers (request_id, sitter_id, by_party, price_cents, message, expires_at, extra_prices)
    values (p_request_id, p_sitter_id, v_party, p_price_cents + private.extras_total(v_thread.extras, coalesce(p_extra_prices, '{}'::jsonb)),
            nullif(trim(p_message), ''), now() + interval '48 hours', private.pick_prices(v_thread.extras, coalesce(p_extra_prices, '{}'::jsonb)));
    return 'countered';
  end if;

  raise exception 'INVALID_ACTION';
end;
$$;

revoke execute on function public.create_booking_request(uuid[], text, date, integer, uuid[], integer, text, jsonb, jsonb) from anon, public;
revoke execute on function public.respond_to_offer(text, uuid, text, integer, text, jsonb) from anon, public;
grant execute on function public.create_booking_request(uuid[], text, date, integer, uuid[], integer, text, jsonb, jsonb) to authenticated;
grant execute on function public.respond_to_offer(text, uuid, text, integer, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Gallery of the showcase: up to 12 photos, seen by members while the Pet Sitter is Pro (always by themselves).
-- Storage: bucket `showcase`, path {sitter_id}/{photo_id}.jpg.
-- ---------------------------------------------------------------------------------------------------------------
create table public.sitter_showcase_photos (
  id uuid primary key default gen_random_uuid(),
  sitter_id uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null unique,
  caption text check (char_length(caption) <= 140),
  created_at timestamptz not null default now()
);
create index sitter_showcase_photos_sitter_idx on public.sitter_showcase_photos (sitter_id, created_at);
alter table public.sitter_showcase_photos enable row level security;

create policy showcase_read on public.sitter_showcase_photos for select to authenticated
  using (sitter_id = (select auth.uid()) or private.is_pro(sitter_id));
create policy showcase_insert on public.sitter_showcase_photos for insert to authenticated
  with check (sitter_id = (select auth.uid()) and private.is_pro((select auth.uid())));
create policy showcase_update on public.sitter_showcase_photos for update to authenticated
  using (sitter_id = (select auth.uid())) with check (sitter_id = (select auth.uid()) and private.is_pro((select auth.uid())));
create policy showcase_delete on public.sitter_showcase_photos for delete to authenticated
  using (sitter_id = (select auth.uid()));
grant select, insert, update, delete on public.sitter_showcase_photos to authenticated;

create trigger a00_sanitize before insert or update on public.sitter_showcase_photos
  for each row execute function private.sanitize_row('caption:line');

create or replace function private.check_showcase_photo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_safe_path(new.storage_path) or split_part(new.storage_path, '/', 1) <> new.sitter_id::text then
    raise exception 'INVALID_PHOTO';
  end if;
  if tg_op = 'INSERT' and (select count(*) from public.sitter_showcase_photos where sitter_id = new.sitter_id) >= 12 then
    raise exception 'SHOWCASE_FULL';
  end if;
  return new;
end;
$$;
create trigger a10_check before insert or update on public.sitter_showcase_photos
  for each row execute function private.check_showcase_photo();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('showcase', 'showcase', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy showcase_objects_write on storage.objects for insert to authenticated
  with check (bucket_id = 'showcase' and (storage.foldername(name))[1] = (select auth.uid())::text and private.is_pro((select auth.uid())));
create policy showcase_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'showcase' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Readable when its photo row is (the table's RLS applies inside the policy).
create policy showcase_objects_read on storage.objects for select to authenticated
  using (bucket_id = 'showcase' and exists (select 1 from public.sitter_showcase_photos p where p.storage_path = name));

-- A closed account leaves no showcase behind (its files are removed by the app before closing).
create or replace function private.forget_showcase()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    delete from public.sitter_showcase_photos where sitter_id = new.id;
  end if;
  return new;
end;
$$;
create trigger z31_forget_showcase after update of deleted_at on public.profiles
  for each row execute function private.forget_showcase();
