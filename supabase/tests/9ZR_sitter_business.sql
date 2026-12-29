-- Statut du Pet Sitter: the member chooses particulier or professionnel; only the server (verify-business) verifies a
-- business number; going back to particulier drops the badge and the business; one Pet Sitter per verified number.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare
  a uuid := '00000000-0000-0000-0000-00000000b0a1';
  b uuid := '00000000-0000-0000-0000-00000000b0a2';
  v_ok boolean; v_res jsonb;
begin
  insert into auth.users (id) values (a), (b);
  perform pg_temp.act(a::text); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country, handle) values (a, 'sitter', 'Lou', 'paris', 'FR', 'Loupro1');
  insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes, sitter_status, business_verified_at)
    values (a, 30, 48.86, 2.35, array['cat'], array['cat'], 'professional', now());
  assert (select sitter_status = 'professional' and business_verified_at is null from public.sitter_profiles where id = a),
    'a member never verifies themselves';
  update public.sitter_profiles set business_verified_at = now() where id = a;
  assert (select business_verified_at is null from public.sitter_profiles where id = a), 'nor later';
  begin
    insert into public.sitter_business (profile_id, country, number, verified) values (a, 'FR', '98277091900016', true); v_ok := false;
  exception when insufficient_privilege then v_ok := true;
  end;
  assert v_ok, 'the business is written by the server only';
  begin
    perform public.business_check_record(a, 'FR', '98277091900016', 'X', 'Y', null); v_ok := false;
  exception when insufficient_privilege then v_ok := true;
  end;
  assert v_ok, 'members cannot record a check';
  reset role;

  -- The server records a verified number.
  v_res := public.business_check_record(a, 'FR', '98277091900016', 'LOU GARDE', 'PARIS', null);
  assert (v_res ->> 'verified')::boolean, 'verified';
  assert (select business_verified_at is not null from public.sitter_profiles where id = a), 'badge';

  perform pg_temp.act(a::text); set local role authenticated;
  assert (select name = 'LOU GARDE' from public.sitter_business where profile_id = a), 'the Pet Sitter reads their business';
  update public.sitter_profiles set bio = 'Bonjour' where id = a;
  assert (select business_verified_at is not null from public.sitter_profiles where id = a), 'badge kept on other changes';
  reset role;

  -- Another Pet Sitter cannot use the same verified number.
  perform pg_temp.act(b::text); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country, handle) values (b, 'sitter', 'Max', 'paris', 'FR', 'Maxpro2');
  insert into public.sitter_profiles (id, age, lat, lng, accepted_species, accepted_sizes) values (b, 30, 48.86, 2.35, array['cat'], array['cat']);
  assert (select count(*) = 0 from public.sitter_business), 'nobody else''s business is visible';
  reset role;
  v_res := public.business_check_record(b, 'FR', '98277091900016', 'LOU GARDE', 'PARIS', null);
  assert v_res ->> 'failure' = 'BUSINESS_TAKEN', 'one Pet Sitter per number';
  assert (select sitter_status = 'professional' and business_verified_at is null from public.sitter_profiles where id = b), 'no badge';
  v_res := public.business_check_record(b, 'CH', '116281710', '', '', 'NAME_MISMATCH');
  assert not (v_res ->> 'verified')::boolean, 'a failed check gives no badge';

  -- Back to particulier: badge and business gone.
  perform pg_temp.act(a::text); set local role authenticated;
  update public.sitter_profiles set sitter_status = 'individual' where id = a;
  assert (select business_verified_at is null from public.sitter_profiles where id = a), 'badge dropped';
  reset role;
  assert not exists (select 1 from public.sitter_business where profile_id = a), 'business forgotten';

  -- Another EU country: the VAT number from VIES, without its prefix.
  v_res := public.business_check_record(b, 'PT', '516123456', 'EXEMPLO PET CARE LDA', 'BRAGA', null);
  assert (v_res ->> 'verified')::boolean, 'a VAT number verified in VIES gives the badge';
  begin
    perform public.business_check_record(b, 'PT', 'PT-516', '', '', null); v_ok := false;
  exception when check_violation then v_ok := true;
  end;
  assert v_ok, 'the number is stored without its prefix or punctuation';

  -- The sign-up lookup is limited per IP address.
  update private.rate_limit_rules set max_hits = 20 where bucket = 'registry_ip';
  for i in 1..20 loop perform public.registry_lookup_allowed('203.0.113.7'); end loop;
  begin
    perform public.registry_lookup_allowed('203.0.113.7'); v_ok := false;
  exception when others then v_ok := sqlerrm like '%RATE_LIMITED%';
  end;
  assert v_ok, '20 lookups per hour per address';
  update private.rate_limit_rules set max_hits = 1000000 where bucket = 'registry_ip';
  raise notice 'sitter business: chosen by the member, verified by the server only, one Pet Sitter per number';
end $$;
