-- A sign-up form learns that an address already has an account; limited per IP address.
do $$
declare
  i integer;
begin
  insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000e001', 'Known.Person@Example.test');
  assert public.email_available('new.person@example.test');
  assert not public.email_available('  known.person@example.TEST ');
  assert public.email_available('not an address');
  -- 10 a minute per address: the 11th check is refused (429).
  update private.rate_limit_rules set max_hits = 10 where bucket = 'email_check';
  delete from private.rate_counters where bucket = 'email_check';
  for i in 1..10 loop perform public.email_available('x' || i || '@example.test'); end loop;
  begin perform public.email_available('y@example.test'); assert false, 'limited';
  exception when others then assert sqlerrm like '%RATE_LIMITED%', sqlerrm; end;
  update private.rate_limit_rules set max_hits = 1000000 where bucket = 'email_check';
  raise notice 'email available: known addresses answered, limited per IP';
end $$;
