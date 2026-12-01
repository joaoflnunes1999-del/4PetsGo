-- Table privileges for the API roles (founder's bug report, 01/12/2026: Google sign-in stuck on
-- "Connexion en cours…" because every read of public.profiles failed with "permission denied").
-- Recent Supabase projects no longer grant table privileges to anon/authenticated by default: they are granted
-- here explicitly, least privilege, and Row Level Security still decides which rows each member sees or writes.
-- Tables written only through SECURITY DEFINER functions (requests, offers, missions, codes, wallet…) are
-- read-only for members; mission_codes stays out of reach (functions only).

grant usage on schema public to anon, authenticated, service_role;

-- Public reference data.
grant select on public.breeds, public.pricing_config to anon, authenticated;

-- The member's own account (RLS: own rows only for writes).
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update on public.sitter_profiles to authenticated;
grant select, insert, update, delete on public.sitter_services to authenticated;
grant select, insert, update on public.personal_details to authenticated;
grant select, insert, update, delete on public.pets to authenticated;
grant select, insert, update, delete on public.pet_care to authenticated;
grant select, insert, update, delete on public.pet_photos to authenticated;

-- Booking, missions and chat: read here, written by the functions (create_booking_request, respond_to_offer…).
grant select on public.booking_requests, public.request_pets, public.negotiation_threads, public.offers to authenticated;
grant select on public.missions, public.mission_events, public.first_night_reports, public.reviews to authenticated;
grant select on public.wallet_entries, public.payouts, public.paw_points_ledger to authenticated;
-- Chat messages are written by the mission parties (RLS), never changed or deleted (no update/delete grant).
grant select, insert on public.messages to authenticated;

-- The server (Edge Functions, service role) keeps full access.
grant all on all tables in schema public to service_role;
