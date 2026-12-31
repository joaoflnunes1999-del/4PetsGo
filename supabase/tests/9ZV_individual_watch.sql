-- Individuals to watch (block B4, 31/12/2026): only the admin (with the second factor) reads the list; an individual
-- Pet Sitter over a limit of the last 12 months is listed with the date it was passed; a professional never; the
-- limits come from private.app_settings; « Contacté le… » is kept.
begin;
create or replace function pg_temp.act(p_uid text, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
end $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000e901'), ('00000000-0000-0000-0000-00000000e902'), ('00000000-0000-0000-0000-00000000e9ad');
insert into public.profiles (id, role, first_name, city_id, country) values
  ('00000000-0000-0000-0000-00000000e901', 'owner', 'Ana', 'paris', 'FR'),
  ('00000000-0000-0000-0000-00000000e902', 'sitter', 'Paul', 'paris', 'FR');
insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values
  ('00000000-0000-0000-0000-00000000e902', 30, 48.87, 2.36, '{dog,cat}', '{cat,dogSmall,dogMedium,dogLarge,dogXL}');
insert into public.sitter_services (sitter_id, type, daily_rates) values
  ('00000000-0000-0000-0000-00000000e902', 'boarding', '{"dogLarge":2340}');
insert into public.pets (id, owner_id, name, species, breed_id, weight_kg) values
  ('00000000-0000-0000-0000-00000000e90f', '00000000-0000-0000-0000-00000000e901', 'Moka', 'dog', 'dog-golden-retriever', 28);
insert into private.admins (user_id) values ('00000000-0000-0000-0000-00000000e9ad');
update private.app_settings set value = 'false' where key = 'care_sheet_required';

do $$
declare v_req text; v_m uuid; v_out jsonb; v_row jsonb; v_i integer;
  v_owner constant text := '00000000-0000-0000-0000-00000000e901';
  v_sitter constant uuid := '00000000-0000-0000-0000-00000000e902';
  v_admin constant text := '00000000-0000-0000-0000-00000000e9ad';
begin
  -- Two completed missions (55 € and 60 € received), as the server would leave them.
  for v_i in 1..2 loop
    perform pg_temp.act(v_owner); set local role authenticated;
    v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000e90f']::uuid[], 'boarding',
      current_date + 400 + v_i * 10, 2, array[v_sitter]::uuid[], 7000);
    reset role; perform pg_temp.act(v_sitter::text); set local role authenticated;
    perform public.respond_to_offer(v_req, v_sitter, 'accept');
    reset role;
    select id into v_m from public.missions where request_id = v_req;
    insert into public.wallet_entries (sitter_id, mission_id, amount_cents, currency, status)
      values (v_sitter, v_m, 5000 + v_i * 500, 'EUR', 'available');
    update public.missions set status = 'completed', ended_at = now() - make_interval(days => 30 - v_i * 10) where id = v_m;
  end loop;

  update private.app_settings set value = '2' where key = 'individual_watch_missions';
  update private.app_settings set value = '1000000' where key = 'individual_watch_cents';

  -- Members and the admin without the second factor read nothing.
  perform pg_temp.act(v_owner, 'aal2'); set local role authenticated;
  begin perform public.admin_individual_watch(); assert false, 'member';
  exception when raise_exception then assert sqlerrm = 'ADMIN_REQUIRED', sqlerrm; end;
  reset role;
  perform pg_temp.act(v_admin, 'aal1'); set local role authenticated;
  begin perform public.admin_individual_watch(); assert false, 'no MFA';
  exception when raise_exception then assert sqlerrm = 'MFA_REQUIRED', sqlerrm; end;
  reset role;

  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  v_out := public.admin_individual_watch();
  assert (v_out ->> 'missions_limit')::int = 2, 'limit read from the settings';
  select r into v_row from jsonb_array_elements(v_out -> 'rows') r where r ->> 'sitter_id' = v_sitter::text;
  assert v_row is not null, 'over 2 missions: listed';
  assert (v_row ->> 'missions')::int = 2 and (v_row -> 'amounts' ->> 'EUR')::int = 11500, 'missions and amount';
  assert (v_row ->> 'crossed_at')::date = (now() - interval '10 days')::date, 'date of the second mission';
  assert v_row ->> 'contacted_at' is null, 'not contacted yet';
  perform public.admin_mark_contacted(v_sitter, 'Appel, lui conseiller le statut d''auto-entrepreneur');
  select r into v_row from jsonb_array_elements(public.admin_individual_watch() -> 'rows') r where r ->> 'sitter_id' = v_sitter::text;
  assert v_row ->> 'contacted_at' is not null, 'contacted kept';
  reset role;

  -- Over the amount only.
  update private.app_settings set value = '99' where key = 'individual_watch_missions';
  update private.app_settings set value = '6000' where key = 'individual_watch_cents';
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  select r into v_row from jsonb_array_elements(public.admin_individual_watch() -> 'rows') r where r ->> 'sitter_id' = v_sitter::text;
  assert (v_row ->> 'crossed_at')::date = (now() - interval '10 days')::date, 'amount passed with the second mission';
  reset role;

  -- A professional is never listed; under both limits, nobody.
  update public.sitter_profiles set sitter_status = 'professional' where id = v_sitter;
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  assert not exists (select 1 from jsonb_array_elements(public.admin_individual_watch() -> 'rows') r where r ->> 'sitter_id' = v_sitter::text), 'professional';
  reset role;
  update public.sitter_profiles set sitter_status = 'individual' where id = v_sitter;
  update private.app_settings set value = '1000000' where key = 'individual_watch_cents';
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  assert not exists (select 1 from jsonb_array_elements(public.admin_individual_watch() -> 'rows') r where r ->> 'sitter_id' = v_sitter::text), 'under the limits';
  reset role;
  raise notice 'individual watch: admin only, limits from the settings, date passed, professionals excluded, contact kept';
end $$;
rollback;
