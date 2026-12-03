-- The town of a Pet Sitter's address: written by the Pet Sitter only, cleaned, bounded, readable by members.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
begin
  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  update public.sitter_profiles set town = E'  Viry​ <b>' where id = auth.uid();
  assert (select town from public.sitter_profiles where id = auth.uid()) = 'Viry', 'town cleaned like any text';
  begin update public.sitter_profiles set town = repeat('a', 81) where id = auth.uid(); assert false, 'town too long';
  exception when check_violation then null; end;
  update public.sitter_profiles set town = 'Lausanne' where id = '00000000-0000-0000-0000-0000000000c2';
  reset role;
  assert (select town from public.sitter_profiles where id = '00000000-0000-0000-0000-0000000000c2') is null, 'nobody writes another Pet Sitter''s town';
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  assert (select town from public.sitter_profiles where id = '00000000-0000-0000-0000-0000000000c1') = 'Viry', 'members read the town';
  reset role;
  raise notice 'sitter town: own only, cleaned, bounded, readable by members';
end $$;
