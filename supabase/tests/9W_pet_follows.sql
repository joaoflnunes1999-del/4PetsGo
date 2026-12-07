-- Pet Sitters follow pets: only for themselves, only Pet Sitters, never their own pet; counts are numbers only;
-- suggestions come from requests and the same city/country, never followed pets.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare v_pet uuid := '00000000-0000-0000-0000-00000000f001'; v_n integer; r record;
begin
  -- Camille (sitter) follows Pistache (Alice's pet, it has a photo in the fixtures).
  perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  select count(*) into v_n from public.pet_follow_suggestions() where pet_id = v_pet;
  assert v_n = 1, 'Pistache (same city, with a photo) is suggested';
  insert into public.pet_follows (follower_id, pet_id) values (auth.uid(), v_pet);
  begin insert into public.pet_follows (follower_id, pet_id) values (auth.uid(), v_pet); assert false, 'once per pet';
  exception when unique_violation then null; end;
  begin insert into public.pet_follows (follower_id, pet_id) values ('00000000-0000-0000-0000-0000000000c2', v_pet);
    assert false, 'nobody follows on behalf of someone else';
  exception when insufficient_privilege then null; end;
  assert (select count(*) from public.pet_follow_suggestions() where pet_id = v_pet) = 0, 'a followed pet is no longer suggested';
  select * into r from public.pet_public_counts(v_pet);
  assert r.followers = 1 and r.photos >= 1, 'counts: followers and photos';

  -- Marc (another sitter) does not see Camille's follows.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c2'); set local role authenticated;
  assert (select count(*) from public.pet_follows) = 0, 'a member sees only their own follows';
  delete from public.pet_follows where follower_id = '00000000-0000-0000-0000-0000000000c1';
  reset role;
  assert (select count(*) from public.pet_follows where follower_id = '00000000-0000-0000-0000-0000000000c1') = 1,
    'cannot remove someone else''s follow';

  -- Owners do not follow (founder's choice), and nobody follows their own pet.
  perform pg_temp.act('00000000-0000-0000-0000-0000000000b2'); set local role authenticated;
  begin insert into public.pet_follows (follower_id, pet_id) values (auth.uid(), v_pet); assert false, 'owners do not follow';
  exception when insufficient_privilege then null; end;
  assert (select count(*) from public.pet_follow_suggestions()) = 0, 'no suggestions for an owner';
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000a1'); set local role authenticated;
  begin insert into public.pet_follows (follower_id, pet_id) values (auth.uid(), v_pet); assert false, 'not one''s own pet';
  exception when insufficient_privilege then null; end;

  -- Unfollow, then the follow goes with the pet.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c1'); set local role authenticated;
  delete from public.pet_follows where pet_id = v_pet and follower_id = auth.uid();
  reset role;
  assert (select count(*) from public.pet_follows where pet_id = v_pet) = 0, 'unfollow removes own follow';
  raise notice 'pet follows: sitters only, for themselves, never their own pet; counts only; suggestions without followed pets';
end $$;
