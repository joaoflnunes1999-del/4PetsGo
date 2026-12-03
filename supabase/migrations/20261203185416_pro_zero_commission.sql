-- 4PetsGo Pro: 0 % commission (founder's decision of 03/12/2026, replaces 1 %). A Master (1 %) keeps a reason to
-- stay Pro; free Pet Sitters keep 5 → 1 % by level. Applies to missions confirmed from now on (the rate is fixed
-- in each mission when it is confirmed).
alter table public.pricing_config alter column pro_commission set default 0;
update public.pricing_config set pro_commission = 0;
