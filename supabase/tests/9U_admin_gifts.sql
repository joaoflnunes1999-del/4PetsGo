-- Gifts of Owner Club / 4PetsGo Pro by the admin: admin + second factor only, by e-mail, added to the current end,
-- withdrawn on demand; the paid subscription and the gifts both count.
create or replace function pg_temp.act(p_uid text, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal)::text, true);
end $$;
do $$
declare
  v_admin text := '00000000-0000-0000-0000-00000000ad09';
  v_owner uuid := '00000000-0000-0000-0000-0000000000b2';
  v_sitter uuid := '00000000-0000-0000-0000-0000000000c2';
  v_out jsonb;
  v_list jsonb;
  v_until timestamptz;
begin
  insert into private.admins (user_id) values (v_admin::uuid) on conflict do nothing;
  update auth.users set email = 'bob@example.test' where id = v_owner;
  update auth.users set email = 'marc@example.test' where id = v_sitter;
  update public.profiles set language = 'pt' where id = v_owner;

  -- A member cannot give, find or list; the admin needs the second factor.
  perform pg_temp.act(v_owner::text, 'aal2'); set local role authenticated;
  begin perform public.admin_grant_membership('bob@example.test', 3); assert false, 'member';
  exception when raise_exception then assert sqlerrm = 'ADMIN_REQUIRED', sqlerrm; end;
  begin perform public.admin_find_member('marc@example.test'); assert false, 'member find';
  exception when raise_exception then assert sqlerrm = 'ADMIN_REQUIRED', sqlerrm; end;
  -- Nor write the gifts table.
  begin insert into private.membership_gifts (member_id, kind, months, starts_at, ends_at) values (v_owner, 'club', 1, now(), now()); assert false, 'insert';
  exception when insufficient_privilege then null; end;
  reset role;
  perform pg_temp.act(v_admin, 'aal1'); set local role authenticated;
  begin perform public.admin_grant_membership('bob@example.test', 3); assert false, 'aal1';
  exception when raise_exception then assert sqlerrm = 'MFA_REQUIRED', sqlerrm; end;
  reset role;

  -- Find: role, kind and language; unknown e-mail → null.
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  v_out := public.admin_find_member(' BOB@example.test ');
  assert v_out ->> 'kind' = 'club' and v_out ->> 'language' = 'pt' and v_out ->> 'role' = 'owner', v_out::text;
  assert public.admin_find_member('nobody@example.test') is null;
  assert public.admin_find_member('marc@example.test') ->> 'kind' = 'pro';
  -- Bad duration, unknown member.
  begin perform public.admin_grant_membership('bob@example.test', 2); assert false, 'duration';
  exception when raise_exception then assert sqlerrm = 'INVALID_DURATION', sqlerrm; end;
  begin perform public.admin_grant_membership('nobody@example.test', 1); assert false, 'unknown';
  exception when raise_exception then assert sqlerrm = 'MEMBER_NOT_FOUND', sqlerrm; end;

  -- Club for the Owner, 3 months: club_until about 3 months from now, the member is in the Club.
  v_out := public.admin_grant_membership('bob@example.test', 3);
  assert v_out ->> 'kind' = 'club' and (v_out ->> 'months')::int = 3, v_out::text;
  reset role;
  select club_until into v_until from public.profiles where id = v_owner;
  assert v_until between now() + interval '89 days' and now() + interval '93 days', v_until::text;
  assert private.is_club(v_owner);

  -- A second gift adds to the end (no day lost).
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  v_out := public.admin_grant_membership('bob@example.test', 1);
  reset role;
  assert (v_out ->> 'until')::timestamptz = v_until + interval '1 month', v_out::text;
  assert (select club_until from public.profiles where id = v_owner) = v_until + interval '1 month';

  -- A Stripe subscription ending earlier does not shorten the gifts; one ending later wins.
  insert into public.owner_subscriptions (profile_id, source, plan, currency, status, current_period_end)
  values (v_owner, 'stripe', 'yearly', 'EUR', 'active', now() + interval '10 days');
  assert (select club_until from public.profiles where id = v_owner) = v_until + interval '1 month';
  update public.owner_subscriptions set current_period_end = now() + interval '2 years' where profile_id = v_owner;
  assert (select club_until from public.profiles where id = v_owner) > now() + interval '700 days';
  delete from public.owner_subscriptions where profile_id = v_owner;
  assert (select club_until from public.profiles where id = v_owner) = v_until + interval '1 month', 'gifts stay after the subscription ends';

  -- Pro for the Pet Sitter, 1 year: commission rule sees Pro.
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  v_out := public.admin_grant_membership('marc@example.test', 12);
  reset role;
  assert v_out ->> 'kind' = 'pro';
  assert private.is_pro(v_sitter);

  -- History, newest first; withdrawing the Pro gift ends Pro.
  perform pg_temp.act(v_admin, 'aal2'); set local role authenticated;
  v_list := public.admin_list_gifts(10);
  assert jsonb_array_length(v_list) = 3 and v_list -> 0 ->> 'kind' = 'pro', v_list::text;
  perform public.admin_revoke_gift((v_list -> 0 ->> 'id')::uuid);
  begin perform public.admin_revoke_gift((v_list -> 0 ->> 'id')::uuid); assert false, 'twice';
  exception when raise_exception then assert sqlerrm = 'GIFT_NOT_FOUND', sqlerrm; end;
  reset role;
  assert not private.is_pro(v_sitter);
  assert (select pro_until from public.sitter_profiles where id = v_sitter) is null;

  -- The member writes their own language, only a known one.
  perform pg_temp.act(v_owner::text); set local role authenticated;
  update public.profiles set language = 'de' where id = v_owner;
  begin update public.profiles set language = 'xx' where id = v_owner; assert false, 'bad language';
  exception when check_violation then null; end;
  reset role;
  assert (select language from public.profiles where id = v_owner) = 'de';
  raise notice 'admin gifts: admin + 2FA, by e-mail, added to the end, subscription and gifts both count, withdrawable';
end $$;
