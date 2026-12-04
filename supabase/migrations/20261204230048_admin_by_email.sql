-- The admin follows the confirmed e-mail address, not only the account id (04/12/2026: the founder deleted and
-- re-created the admin account, and the admin mark stayed on the deleted id). An address counts only once it is
-- confirmed (or comes from Google / Apple, which confirm it); the second factor is still required.
create table private.admin_emails (
  email text primary key check (email = lower(email))
);

create or replace function private.is_admin(p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_uid is not null and (
    exists (select 1 from private.admins where user_id = p_uid)
    or exists (
      select 1 from auth.users u join private.admin_emails e on e.email = lower(u.email)
      where u.id = p_uid and u.email_confirmed_at is not null));
$$;
revoke all on function private.is_admin(uuid) from public, anon, authenticated;

create or replace function public.my_admin_status()
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  select jsonb_build_object('admin', private.is_admin((select auth.uid())), 'mfa', private.session_aal() = 'aal2');
$$;

-- admin_dashboard: same body, the admin check through private.is_admin.
do $$
declare
  v_def text := pg_get_functiondef('public.admin_dashboard(integer, text)'::regprocedure);
begin
  v_def := replace(v_def,
    'if v_uid is null or not exists (select 1 from private.admins where user_id = v_uid) then raise exception ''ADMIN_REQUIRED''; end if;',
    'if not private.is_admin(v_uid) then raise exception ''ADMIN_REQUIRED''; end if;');
  if position('private.is_admin(v_uid)' in v_def) = 0 then raise exception 'admin_dashboard check not found'; end if;
  execute v_def;
end $$;
