-- 4PetsGo Pro: the server alone writes subscriptions and pro_until; Pro gives 1 % commission and the full statistics.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare
  v_c1 uuid := '00000000-0000-0000-0000-0000000000c1';
  v_c2 uuid := '00000000-0000-0000-0000-0000000000c2';
  v_cfg public.pricing_config;
  v_stats jsonb;
begin
  select * into v_cfg from public.pricing_config where country = 'FR';
  -- A member cannot make themself Pro.
  perform pg_temp.act(v_c1::text); set local role authenticated;
  update public.sitter_profiles set pro_until = now() + interval '1 year' where id = auth.uid();
  begin perform public.pro_sync_subscription(auth.uid(), 'stripe', 'monthly', 'EUR', 'active', now() + interval '30 days', false);
    assert false, 'members cannot write subscriptions';
  exception when insufficient_privilege then null; end;
  begin insert into public.sitter_subscriptions (profile_id, source, plan, status) values (auth.uid(), 'stripe', 'monthly', 'active');
    assert false, 'no direct insert';
  exception when insufficient_privilege then null; end;
  reset role;
  assert (select pro_until from public.sitter_profiles where id = v_c1) is null, 'pro_until is server-owned';
  assert not private.is_pro(v_c1);

  -- The webhook (server) records an active subscription: Pro until the end of the period.
  perform public.pro_sync_subscription(v_c1, 'stripe', 'monthly', 'EUR', 'active', now() + interval '30 days', false, 'sub_test_1');
  assert private.is_pro(v_c1), 'active subscription makes Pro';
  assert (select pro_until from public.sitter_profiles where id = v_c1) > now() + interval '29 days';
  assert private.sitter_commission_for(v_c1, v_cfg) = 0.01, 'Pro pays 1 %';
  assert private.sitter_commission_for(v_c2, v_cfg) = (v_cfg.sitter_commission ->> private.sitter_level(
    (select paw_points from public.sitter_profiles where id = v_c2)))::numeric, 'free: the level''s rate';

  -- The second month is offered once.
  assert public.pro_claim_second_month(v_c1) = true;
  assert public.pro_claim_second_month(v_c1) = false, 'only once';

  -- Only the subscriber reads their subscription; members see the public Pro mark.
  perform pg_temp.act(v_c1::text); set local role authenticated;
  assert (select count(*) from public.sitter_subscriptions) = 1;
  v_stats := public.my_sitter_stats(90);
  assert (v_stats ->> 'pro')::boolean and v_stats ? 'areaRequests' and v_stats ? 'prices', v_stats::text;
  reset role;
  perform pg_temp.act(v_c2::text); set local role authenticated;
  assert (select count(*) from public.sitter_subscriptions) = 0, 'other subscriptions are private';
  assert (select pro_until is not null from public.sitter_profiles where id = v_c1), 'the Pro mark is public';
  begin perform public.my_sitter_stats(30); assert false, '30 days need Pro';
  exception when others then assert sqlerrm = 'PRO_REQUIRED', sqlerrm; end;
  v_stats := public.my_sitter_stats(7);
  assert not (v_stats ->> 'pro')::boolean and not (v_stats ? 'prices') and v_stats ? 'impressions', v_stats::text;
  reset role;

  -- Cancelled: no longer Pro.
  perform public.pro_sync_subscription(v_c1, 'stripe', 'monthly', 'EUR', 'canceled', now() + interval '10 days', false);
  assert not private.is_pro(v_c1) and (select pro_until from public.sitter_profiles where id = v_c1) is null;
  raise notice 'sitter pro: server-only subscriptions, 1 %% commission, full stats for Pro, 7-day totals for free, second month once';
end $$;
do $$
begin
  insert into public.stripe_customers (profile_id, customer_id) values ('00000000-0000-0000-0000-0000000000c1', 'cus_test_1');
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-0000000000c1', 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform * from public.stripe_customers; assert false, 'members never read Stripe customers';
  exception when insufficient_privilege then null; end;
  reset role;
  raise notice 'stripe customers: server only';
end $$;

-- Pro never touches Paw Points (founder's question, 03/12/2026): no function that writes paw_points reads Pro,
-- apart from the guard that keeps both fields server-only.
do $$
declare
  v_bad text;
begin
  select string_agg(p.proname, ', ') into v_bad
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private')
    and p.prosrc ~* 'paw_points\s*(=|:=|\+)'
    and p.prosrc ~* '(is_pro|pro_until|sitter_subscriptions)'
    and p.proname <> 'protect_sitter_server_fields';
  assert v_bad is null, 'functions mixing Pro and Paw Points: ' || v_bad;
  raise notice 'sitter pro: Paw Points never depend on Pro';
end $$;
