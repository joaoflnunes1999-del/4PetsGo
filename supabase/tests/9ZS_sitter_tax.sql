-- Informations fiscales (DAC7): the tax number is written by the server only, read by its Pet Sitter only; a Pet
-- Sitter living in the EU can be paid only with it (or a verified business); outside the EU nothing is asked.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare
  a uuid := '00000000-0000-0000-0000-00000000c0a1';
  b uuid := '00000000-0000-0000-0000-00000000c0a2';
  c uuid := '00000000-0000-0000-0000-00000000c0a3';
  v_ok boolean;
begin
  insert into auth.users (id) values (a), (b), (c);
  perform pg_temp.act(a::text); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country, handle) values (a, 'sitter', 'Ana', 'paris', 'PT', 'Anatax1');
  insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values (a, 30, 41.55, -8.42, array['cat'], array['cat']);
  begin
    insert into public.sitter_tax (profile_id, country, tin) values (a, 'PT', '123456789'); v_ok := false;
  exception when insufficient_privilege then v_ok := true;
  end;
  assert v_ok, 'the tax number is written by the server only';
  begin
    perform public.tax_record(a, 'PT', '123456789'); v_ok := false;
  exception when insufficient_privilege then v_ok := true;
  end;
  assert v_ok, 'members cannot record it';
  reset role;

  assert not public.tax_info_ok(a), 'living in the EU without a tax number: no payout';
  perform public.tax_record(a, 'PT', '123456789');
  assert public.tax_info_ok(a), 'with it: payouts';

  perform pg_temp.act(a::text); set local role authenticated;
  assert (select tin = '123456789' from public.sitter_tax where profile_id = a), 'the Pet Sitter reads their own';
  reset role;

  -- Nobody else reads it (an Owner, another member).
  perform pg_temp.act(b::text); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country, handle) values (b, 'owner', 'Max', 'paris', 'FR', 'Maxtax2');
  assert (select count(*) = 0 from public.sitter_tax), 'never shown to others';
  reset role;
  begin
    perform public.tax_record(b, 'FR', '1234567890123'); v_ok := false;
  exception when others then v_ok := sqlerrm like '%SITTERS_ONLY%';
  end;
  assert v_ok, 'only Pet Sitters have a tax number here';

  -- Living in Switzerland: nothing asked. A verified business serves as tax number.
  insert into public.profiles (id, role, first_name, city_id, country, handle) values (c, 'sitter', 'Léa', 'geneve', 'CH', 'Leatax3');
  insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values (c, 30, 46.2, 6.14, array['cat'], array['cat']);
  assert public.tax_info_ok(c), 'outside the EU: nothing to give';
  begin
    perform public.tax_record(c, 'CH', '7561234567890'); v_ok := false;
  exception when others then v_ok := sqlerrm like '%TAX_NOT_REQUIRED%';
  end;
  assert v_ok, 'no tax number recorded outside the EU';
  update public.profiles set country = 'FR' where id = c;
  assert not public.tax_info_ok(c), 'moved to France: asked';
  perform public.business_check_record(c, 'FR', '98277091900016', 'LEA GARDE', 'PARIS', null);
  assert public.tax_info_ok(c), 'a verified business serves as tax number';
  raise notice 'sitter tax: server-written, private, required for payouts in the EU only';
end $$;
