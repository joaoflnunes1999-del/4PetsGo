-- « Un compte existe déjà avec cette adresse e-mail » (founder's request of 04/12/2026): the sign-up forms ask while
-- the address is typed, instead of the silent « check your e-mail » that Supabase gives for a known address (with
-- confirmations on, it answers as if a new account was made, and no e-mail ever arrives). Public before the account
-- exists, so it is limited per IP address (10 a minute: enough to type, too slow to probe a list of addresses).
insert into private.rate_limit_rules (bucket, max_hits, window_seconds) values ('email_check', 10, 60)
  on conflict (bucket) do nothing;

create or replace function public.email_available(p_email text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  perform private.hit('email_check', coalesce(auth.uid()::text, 'ip:' || private.request_ip()));
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then return true; end if;
  return not exists (select 1 from auth.users where lower(email) = v_email);
end;
$$;
revoke all on function public.email_available(text) from public;
grant execute on function public.email_available(text) to anon, authenticated;
