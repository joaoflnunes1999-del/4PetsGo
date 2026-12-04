-- Europe (04/12/2026): 30 served countries (Iceland blocked), euros except Switzerland, minimum prices scaled by the minimum wage,
-- the same km rate, fees and commissions everywhere; a member in Spain gets Spain's minimum price.
do $$
declare
  v_owner uuid := '00000000-0000-0000-0000-00000000e501';
  v_cat uuid;
  v_dog uuid;
begin
  assert (select count(*) from public.pricing_config) = 30, 'served countries';
  assert not exists (select 1 from public.pricing_config where country = 'IS'), 'Iceland blocked';
  assert (select count(*) from public.pricing_config where currency = 'CHF') = 1, 'francs in Switzerland only';
  assert (select currency from public.pricing_config where country = 'CH') = 'CHF';
  assert (select bool_and(currency = 'EUR') from public.pricing_config where country <> 'CH'), 'euros elsewhere';
  assert (select bool_and(km_rate_cents = 37) from public.pricing_config where country <> 'CH'), 'same km rate';
  assert (select bool_and(owner_fee_rate = 0.05 and club_owner_fee_rate = 0.01 and pro_commission = 0)
          from public.pricing_config), 'same fees and commissions';
  assert (select min_daily_cents from public.pricing_config where country = 'CH')
         = '{"cat":2020,"dogSmall":2140,"dogMedium":2610,"dogLarge":3080,"dogXL":4030}'::jsonb, 'Switzerland unchanged';
  assert (select (min_daily_cents ->> 'dogMedium')::int from public.pricing_config where country = 'DE') = 1410, 'Germany';
  assert (select (min_daily_cents ->> 'cat')::int from public.pricing_config where country = 'BG') = 290, 'Bulgaria';

  -- An Owner in Spain: Spain's minimum (cat 6,40 €, dog of 30 kg 9,80 €), for 2 days.
  insert into auth.users (id) values (v_owner);
  insert into public.profiles (id, role, first_name, city_id, country) values (v_owner, 'owner', 'Lucía', 'madrid', 'ES');
  insert into public.pets (owner_id, name, species, breed_id) values (v_owner, 'Misi', 'cat', 'cat-mixed') returning id into v_cat;
  insert into public.pets (owner_id, name, species, breed_id, weight_kg) values (v_owner, 'Toby', 'dog', 'dog-mixed', 30) returning id into v_dog;
  assert private.request_floor_cents('boarding', 'ES', array[v_cat, v_dog], 2) = (640 + 980) * 2, 'Spanish floor';

  -- A country that is not served is refused.
  begin
    insert into public.profiles (id, role, first_name, city_id, country) values (gen_random_uuid(), 'owner', 'X', 'x', 'US');
    raise exception 'US accepted';
  exception when foreign_key_violation then null;
  end;
  raise notice 'europe: 30 countries (no Iceland), euros except CHF, minimum prices by country, the same km rate and fees';
end $$;
