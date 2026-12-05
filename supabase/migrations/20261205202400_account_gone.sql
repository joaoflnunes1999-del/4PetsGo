-- One e-mail, one account, everywhere (founder's request of 05/12/2026): an account deleted in one browser must be
-- gone in every other browser too. Until now a browser that kept the deleted account's session (its access token
-- lives up to an hour) could still read and write, and even send the deleted profile back.
-- Now every Data API request (reads included) and every Storage upload made with the session of a deleted account
-- is refused: HTTP 401 ACCOUNT_DELETED. The app then forgets the account on that device and returns to the sign-in.

-- Deleted: the sign-in no longer exists, or the profile was closed (close_my_account sets deleted_at first).
create or replace function private.account_gone(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (select 1 from auth.users u where u.id = p_uid)
      or exists (select 1 from public.profiles p where p.id = p_uid and p.deleted_at is not null);
$$;
revoke all on function private.account_gone(uuid) from public, anon;
grant execute on function private.account_gone(uuid) to authenticated;

create or replace function public.check_request()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_method text := current_setting('request.method', true);
  v_ip text := private.request_ip();
  v_role text := coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::json ->> 'role';
begin
  if v_role = 'service_role' then
    return;
  end if;
  -- A deleted account's session: refused for reads and writes alike.
  if v_role = 'authenticated' and auth.uid() is not null and private.account_gone(auth.uid()) then
    raise sqlstate 'PGRST' using
      message = json_build_object(
        'code', 'ACCOUNT_DELETED',
        'message', 'Ce compte a été supprimé.',
        'details', null)::text,
      detail = json_build_object('status', 401, 'headers', json_build_object())::text;
  end if;
  if v_method is null or v_method in ('GET', 'HEAD', 'OPTIONS') then
    return;
  end if;
  if not private.app_version_ok() then
    raise sqlstate 'PGRST' using
      message = json_build_object(
        'code', 'APP_OUTDATED',
        'message', 'Une nouvelle version de 4PetsGo est disponible. Rechargez la page.',
        'details', null)::text,
      detail = json_build_object('status', 426, 'headers', json_build_object())::text;
  end if;
  if auth.uid() is not null then
    perform private.hit('api_write_user', auth.uid()::text);
    perform private.hit('api_write_ip', v_ip);
  else
    perform private.hit('api_write_anon_ip', v_ip);
  end if;
end;
$$;

-- Storage does not pass through check_request: its upload policies all call storage_quota_ok.
create or replace function private.storage_quota_ok(p_bucket text, p_per_hour integer, p_total integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not private.account_gone(auth.uid())
     and (select count(*) from storage.objects o
          where o.bucket_id = p_bucket and o.owner = auth.uid() and o.created_at > now() - interval '1 hour') < p_per_hour
     and (select count(*) from storage.objects o where o.bucket_id = p_bucket and o.owner = auth.uid()) < p_total;
$$;
