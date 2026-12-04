-- Admin dashboard: only an admin with the second factor (aal2) reads it; only numbers come back.
create or replace function pg_temp.act(p_uid text, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
end $$;
do $$
declare
  v_admin text := '00000000-0000-0000-0000-00000000ad01';
  v_owner text := '00000000-0000-0000-0000-0000000000a1';
  v_out jsonb;
begin
  insert into private.admins (user_id) values (v_admin::uuid);

  -- A member is refused, even with a second factor.
  perform pg_temp.act(v_owner, 'aal2'); set local role authenticated;
  begin perform public.admin_dashboard(30, null); assert false, 'member';
  exception when raise_exception then assert sqlerrm = 'ADMIN_REQUIRED', sqlerrm; end;
  assert (public.my_admin_status() ->> 'admin')::boolean = false;
  perform public.touch_activity();
  reset role;

  -- The admin without the second factor is refused.
  perform pg_temp.act(v_admin, 'aal1'); set local role authenticated;
  assert (public.my_admin_status() ->> 'admin')::boolean and not (public.my_admin_status() ->> 'mfa')::boolean;
  begin perform public.admin_dashboard(30, null); assert false, 'aal1';
  exception when raise_exception then assert sqlerrm = 'MFA_REQUIRED', sqlerrm; end;
  reset role;

  -- With it: totals, funnels and lost requests, no personal data.
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  v_out := public.admin_dashboard(null, null);
  reset role;
  assert (v_out -> 'users' ->> 'owners')::int >= 1, v_out::text;
  assert (v_out -> 'activity' ->> 'online')::int >= 1, 'the owner was active';
  assert jsonb_typeof(v_out -> 'missions' -> 'boarding') = 'object';
  assert jsonb_array_length(v_out -> 'owner_funnel') = 8 and jsonb_array_length(v_out -> 'sitter_funnel') = 5;
  assert (v_out -> 'owner_funnel' -> 0 ->> 'n')::int >= (v_out -> 'owner_funnel' -> 7 ->> 'n')::int;
  assert v_out ? 'lost_requests' and v_out -> 'money' ? 'EUR';
  assert v_out::text !~* '(@[a-z]+\.|first_name|handle)', 'no personal data';
  -- Country filter.
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  v_out := public.admin_dashboard(7, 'CH');
  reset role;
  assert v_out ->> 'country' = 'CH';

  -- Nobody can add themselves as admin.
  perform pg_temp.act(v_owner, 'aal2'); set local role authenticated;
  begin insert into private.admins (user_id) values (v_owner::uuid); assert false, 'self admin';
  exception when insufficient_privilege then null; end;
  reset role;
  -- By confirmed e-mail: an account re-created with the admin address is admin again (unconfirmed: not yet).
  insert into private.admin_emails (email) values ('boss@example.test');
  insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000ad02', 'Boss@Example.test');
  perform pg_temp.act('00000000-0000-0000-0000-00000000ad02', 'aal2'); set local role authenticated;
  assert not (public.my_admin_status() ->> 'admin')::boolean, 'unconfirmed address';
  reset role;
  update auth.users set email_confirmed_at = now() where id = '00000000-0000-0000-0000-00000000ad02';
  perform pg_temp.act('00000000-0000-0000-0000-00000000ad02', 'aal2'); set local role authenticated;
  assert (public.my_admin_status() ->> 'admin')::boolean, 'confirmed admin address';
  assert (public.admin_dashboard(7, null) -> 'users') is not null;
  reset role;
  -- Series, insights and the accounting lines: admin + second factor only.
  perform pg_temp.act(v_owner, 'aal2'); set local role authenticated;
  begin perform public.admin_timeseries(12, null); assert false, 'member series';
  exception when raise_exception then assert sqlerrm = 'ADMIN_REQUIRED'; end;
  begin perform public.admin_missions_export(current_date - 30, current_date, null); assert false, 'member export';
  exception when raise_exception then assert sqlerrm = 'ADMIN_REQUIRED'; end;
  reset role;
  perform pg_temp.act(v_admin, 'aal1'); set local role authenticated;
  begin perform public.admin_insights(30, null); assert false, 'aal1 insights';
  exception when raise_exception then assert sqlerrm = 'MFA_REQUIRED'; end;
  reset role;
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  v_out := public.admin_timeseries(12, null);
  assert jsonb_array_length(v_out -> 'months') = 12 and jsonb_array_length(v_out -> 'days') = 30, 'series length';
  assert (v_out -> 'months' -> 11 -> 'money') ? 'EUR';
  v_out := public.admin_insights(null, null);
  assert v_out ? 'averages' and v_out ? 'conversion' and v_out ? 'countries' and v_out ? 'payments_health', v_out::text;
  v_out := public.admin_missions_export(current_date - 1000, current_date + 1, null);
  assert jsonb_typeof(v_out) = 'array';
  assert v_out::text !~* '(first_name|handle|@[a-z]+\.)', 'no personal data in the lines';
  begin perform public.admin_missions_export(current_date, current_date - 1, null); assert false, 'period';
  exception when raise_exception then assert sqlerrm = 'INVALID_PERIOD'; end;
  reset role;
  raise notice 'admin dashboard: admin + second factor only, totals and funnels, no personal data';
end $$;
