-- Care sheet health fields: written by the owner (cleaned), read by the sitter of a confirmed mission only.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
begin
  perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  update public.pet_care set allergies = E'Poulet​ <b>et</b> pollen', health_conditions = 'Dysplasie légère', special_care = 'Pas d''escaliers'
  where pet_id = '00000000-0000-0000-0000-00000000f001';
  assert (select allergies from public.pet_care where pet_id = '00000000-0000-0000-0000-00000000f001') = 'Poulet et pollen', 'cleaned';
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000b2'); set local role authenticated;
  assert (select count(*) from public.pet_care where pet_id = '00000000-0000-0000-0000-00000000f001') = 0, 'outsider sees nothing';
  reset role;
  raise notice 'pet care: allergies, conditions and special care cleaned, private to the owner and the mission sitter';
end $$;
