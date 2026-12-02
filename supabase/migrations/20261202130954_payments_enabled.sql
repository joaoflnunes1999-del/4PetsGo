-- Whether this project takes payments (Stripe switched on): the app shows "Payer" instead of "Confirmer".
create or replace function public.payments_enabled()
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  select private.payments_required();
$$;
revoke execute on function public.payments_enabled() from anon, public;
grant execute on function public.payments_enabled() to authenticated, service_role;
