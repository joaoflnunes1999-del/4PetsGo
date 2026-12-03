-- « Mes clients » (Pro): private notes about an Owner one has worked with, invitations to book again.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare
  v_owner uuid := '00000000-0000-0000-0000-00000000b101';
  v_other uuid := '00000000-0000-0000-0000-00000000b102';
  v_sitter uuid := '00000000-0000-0000-0000-00000000b103';
  v_offer uuid;
  v_n int;
begin
  insert into auth.users (id) values (v_owner), (v_other), (v_sitter);
  insert into public.profiles (id, role, first_name, city_id, country) values
    (v_owner, 'owner', 'Anne', 'paris', 'FR'), (v_other, 'owner', 'Marc', 'paris', 'FR'), (v_sitter, 'sitter', 'Paul', 'paris', 'FR');
  insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values (v_sitter, 30, 48.86, 2.35, '{dog}', '{dogMedium}');
  -- A completed mission between the sitter and Anne.
  insert into public.booking_requests (id, owner_id, service, start_date, days, country, currency, floor_cents)
    values ('4PG-CLIENT', v_owner, 'boarding', current_date - 10, 3, 'FR', 'EUR', 6000);
  insert into public.negotiation_threads (request_id, sitter_id) values ('4PG-CLIENT', v_sitter);
  insert into public.offers (request_id, sitter_id, by_party, price_cents, expires_at, status)
    values ('4PG-CLIENT', v_sitter, 'owner', 9000, now() + interval '1 day', 'accepted') returning id into v_offer;
  insert into public.missions (request_id, owner_id, sitter_id, offer_id, price_cents, start_date, end_date, status)
    values ('4PG-CLIENT', v_owner, v_sitter, v_offer, 9000, current_date - 10, current_date - 8, 'completed');

  -- Without Pro: no notes, no invitations.
  perform pg_temp.act(v_sitter::text); set local role authenticated;
  begin insert into public.sitter_client_notes (sitter_id, owner_id, note) values (v_sitter, v_owner, 'x'); assert false, 'notes are Pro';
  exception when insufficient_privilege then null; end;
  begin perform public.invite_client(v_owner); assert false, 'invites are Pro';
  exception when raise_exception then assert sqlerrm = 'PRO_REQUIRED', sqlerrm; end;
  reset role;

  perform public.pro_sync_subscription(v_sitter, 'stripe', 'monthly', 'EUR', 'active', now() + interval '30 days', false, 'sub_clients');
  perform pg_temp.act(v_sitter::text); set local role authenticated;
  -- A note about a client, cleaned; never about someone they have not worked with.
  insert into public.sitter_client_notes (sitter_id, owner_id, note) values (v_sitter, v_owner, E'Clé chez la voisine <b>Mme Roux</b>​');
  assert (select note from public.sitter_client_notes where owner_id = v_owner) = 'Clé chez la voisine Mme Roux', 'note cleaned';
  begin insert into public.sitter_client_notes (sitter_id, owner_id, note) values (v_sitter, v_other, 'x'); assert false, 'only clients';
  exception when insufficient_privilege then null; end;
  -- Invitations: clients only, once per 30 days.
  perform public.invite_client(v_owner);
  begin perform public.invite_client(v_owner); assert false, 'once per 30 days';
  exception when raise_exception then assert sqlerrm = 'INVITE_TOO_SOON', sqlerrm; end;
  begin perform public.invite_client(v_other); assert false, 'only clients';
  exception when raise_exception then assert sqlerrm = 'NOT_A_CLIENT', sqlerrm; end;
  reset role;

  -- The Owner sees the invitation with the sitter's username, never the notes.
  perform pg_temp.act(v_owner::text); set local role authenticated;
  select count(*) into v_n from public.my_client_invites() where sitter_id = v_sitter;
  assert v_n = 1, 'the owner sees the invitation';
  select count(*) into v_n from public.sitter_client_notes;
  assert v_n = 0, 'notes stay private';
  reset role;
  -- Another member sees nothing.
  perform pg_temp.act(v_other::text); set local role authenticated;
  assert (select count(*) from public.my_client_invites()) = 0;
  assert (select count(*) from public.client_invites) = 0;
  reset role;

  -- A closed account leaves no notes or invitations.
  update public.profiles set deleted_at = now() where id = v_owner;
  assert not exists (select 1 from public.sitter_client_notes where owner_id = v_owner), 'notes forgotten';
  assert not exists (select 1 from public.client_invites where owner_id = v_owner), 'invites forgotten';
  raise notice 'sitter clients: Pro-only private notes about real clients, invitations once per 30 days, forgotten on closing';
end $$;
