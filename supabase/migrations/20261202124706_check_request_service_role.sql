-- The API's db_pre_request runs for every role, the server (service role) included: it must be allowed to call it
-- (it returns at once for the service role, which is never rate limited). Without it every Edge Function RPC got 403.
grant execute on function public.check_request() to service_role;
