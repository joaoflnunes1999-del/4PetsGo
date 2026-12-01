-- Fixes from the Supabase performance advisor (03/12/2026), on the empty production project.

-- Foreign keys used by joins and by cascades when a member or a photo is deleted get a covering index.
-- (The two country keys point at the 2-row pricing_config table, never deleted: no index needed.)
create index if not exists booking_requests_locked_offer_idx on public.booking_requests (locked_offer_id);
create index if not exists booking_requests_locked_sitter_idx on public.booking_requests (locked_sitter_id);
create index if not exists first_night_reports_sitter_idx on public.first_night_reports (sitter_id);
create index if not exists messages_sender_idx on public.messages (sender_id);
create index if not exists mission_events_actor_idx on public.mission_events (actor_id);
create index if not exists missions_offer_idx on public.missions (offer_id);
create index if not exists paw_points_ledger_sitter_idx on public.paw_points_ledger (sitter_id);
create index if not exists payouts_sitter_idx on public.payouts (sitter_id);
create index if not exists pets_breed_idx on public.pets (breed_id);
create index if not exists pets_main_photo_idx on public.pets (main_photo_id);
create index if not exists reviews_author_idx on public.reviews (author_id);
create index if not exists wallet_entries_payout_idx on public.wallet_entries (payout_id);

-- Every table has a primary key.
alter table private.api_usage add column id bigint generated always as identity primary key;

-- One permissive SELECT policy per table and role (each extra policy is evaluated for every row).
drop policy pet_care_owner_all on public.pet_care;
drop policy pet_care_sitter_read on public.pet_care;
create policy pet_care_read on public.pet_care for select to authenticated
  using (
    exists (select 1 from public.pets p where p.id = pet_id and p.owner_id = (select auth.uid()))
    or (select private.sitter_has_active_mission_for_pet(pet_id))
  );
create policy pet_care_owner_insert on public.pet_care for insert to authenticated
  with check (exists (select 1 from public.pets p where p.id = pet_id and p.owner_id = (select auth.uid())));
create policy pet_care_owner_update on public.pet_care for update to authenticated
  using (exists (select 1 from public.pets p where p.id = pet_id and p.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.pets p where p.id = pet_id and p.owner_id = (select auth.uid())));
create policy pet_care_owner_delete on public.pet_care for delete to authenticated
  using (exists (select 1 from public.pets p where p.id = pet_id and p.owner_id = (select auth.uid())));

drop policy sitter_services_write_self on public.sitter_services;
create policy sitter_services_insert_self on public.sitter_services for insert to authenticated
  with check (sitter_id = (select auth.uid()));
create policy sitter_services_update_self on public.sitter_services for update to authenticated
  using (sitter_id = (select auth.uid())) with check (sitter_id = (select auth.uid()));
create policy sitter_services_delete_self on public.sitter_services for delete to authenticated
  using (sitter_id = (select auth.uid()));
