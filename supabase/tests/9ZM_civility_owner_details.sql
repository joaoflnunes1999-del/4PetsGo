-- Civility and the Owner's private details: last name and civility without birth date or phone; a Pet Sitter
-- still needs both; the civility is Madame or Monsieur only; nobody else reads them.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare v_ok boolean;
begin
  insert into auth.users (id) values ('00000000-0000-0000-0000-00000000f201'), ('00000000-0000-0000-0000-00000000f202');

  -- An Owner: last name and civility only.
  perform pg_temp.act('00000000-0000-0000-0000-00000000f201'); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country, handle) values ('00000000-0000-0000-0000-00000000f201', 'owner', 'Inès', 'paris', 'FR', 'Ines2026');
  insert into public.personal_details (id, last_name, civility) values ('00000000-0000-0000-0000-00000000f201', 'Durand', 'mrs');
  assert (select civility from public.personal_details where id = '00000000-0000-0000-0000-00000000f201') = 'mrs', 'owner civility kept';
  update public.personal_details set civility = 'mr' where id = '00000000-0000-0000-0000-00000000f201';
  begin
    update public.personal_details set civility = 'unsaid' where id = '00000000-0000-0000-0000-00000000f201';
    v_ok := false;
  exception when check_violation then v_ok := true;
  end;
  assert v_ok, 'only Madame or Monsieur accepted';
  reset role;

  -- A Pet Sitter without a birth date or phone is refused.
  perform pg_temp.act('00000000-0000-0000-0000-00000000f202'); set local role authenticated;
  insert into public.profiles (id, role, first_name, city_id, country, handle) values ('00000000-0000-0000-0000-00000000f202', 'sitter', 'Léo', 'paris', 'FR', 'Leo2026');
  begin
    insert into public.personal_details (id, last_name, civility) values ('00000000-0000-0000-0000-00000000f202', 'Petit', 'mr');
    v_ok := false;
  exception when others then v_ok := sqlerrm = 'SITTER_DETAILS_REQUIRED';
  end;
  assert v_ok, 'sitter without birth date and phone refused';
  insert into public.personal_details (id, last_name, birth_date, phone, civility) values ('00000000-0000-0000-0000-00000000f202', 'Petit', '1991-05-02', '+33612345678', 'mr');
  -- Other members never read them.
  assert (select count(*) from public.personal_details) = 1, 'only own details visible';
  reset role;
  raise notice 'civility: owner details without birth date or phone, sitters still complete, private';
end $$;
