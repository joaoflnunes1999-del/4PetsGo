-- Minimum web app version for writes (founder's bug report, 02/12/2026): a browser tab left open on an old version
-- of the app sent a deleted account's profile and pets to the new account made with the same Google address.
-- The app names its version in X-Client-Info ("4petsgo/<build id yyyymmddhhmmss>", or "4petsgo/dev",
-- "4petsgo/native"). When private.app_settings.min_web_build is set (on the project; not in local tests or demo),
-- every Data API write (POST, PATCH, PUT, DELETE, RPC) from a web version without the tag or older than it is
-- refused with HTTP 426 APP_OUTDATED. Reads stay open; the server (service role) is never concerned.

create or replace function private.app_version_ok()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_headers text := nullif(current_setting('request.headers', true), '');
  v_min text := (select value #>> '{}' from private.app_settings where key = 'min_web_build');
  v_tag text;
begin
  if v_min is null or v_headers is null then
    return true;
  end if;
  v_tag := substring(coalesce(v_headers::json ->> 'x-client-info', '') from '4petsgo/([A-Za-z0-9]+)');
  if v_tag is null then
    return false; -- versions made before the tag existed
  end if;
  if v_tag ~ '^[0-9]{14}$' then
    return v_tag >= v_min;
  end if;
  return true; -- development builds and the iPhone app
end;
$$;
revoke all on function private.app_version_ok() from public;

create or replace function public.check_request()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_method text := current_setting('request.method', true);
  v_ip text := private.request_ip();
begin
  if v_method is null or v_method in ('GET', 'HEAD', 'OPTIONS') then
    return;
  end if;
  if coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::json ->> 'role' = 'service_role' then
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
revoke all on function public.check_request() from public;
grant execute on function public.check_request() to anon, authenticated, service_role;
