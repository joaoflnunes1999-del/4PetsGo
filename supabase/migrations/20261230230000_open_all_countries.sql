-- Founder's decision of 30/12/2026: every configured country opens to new members, everywhere (the 27 countries of the
-- European Union, Switzerland and Liechtenstein, Norway, the United Kingdom). Replaces the launch area (all of France
-- and Portugal, Switzerland within 50 km of Viry): the zone and its checks are removed. pricing_config.open stays the
-- way to close a country later (COUNTRY_NOT_OPEN).
update public.pricing_config set open = true where country in (
  'FR', 'CH', 'LU', 'IE', 'DE', 'NL', 'BE', 'ES', 'SI', 'LT', 'PL', 'CY', 'PT', 'HR', 'GR',
  'MT', 'CZ', 'SK', 'EE', 'HU', 'RO', 'LV', 'BG', 'DK', 'GB', 'NO', 'SE', 'AT', 'FI', 'IT'
);

drop trigger if exists a05_launch_zone on public.sitter_profiles;
drop function if exists private.sitter_in_launch_zone();
drop function if exists private.place_open(text, double precision, double precision);
drop function if exists private.in_launch_zone(double precision, double precision);
delete from private.app_settings where key = 'launch_zone';

-- Minimum daily prices of the countries without a national minimum wage in euros (founder's approval of 30/12/2026),
-- same rule of three as the others (France's prices x reference wage / 1 823 EUR, rounded to 10 cents). Reference wage:
-- 64.86 % of the full-time median monthly earnings (Eurostat SES 2022, earn_ses22_mdeci), the average ratio of the
-- 2026 minimum wage to that median in France, Germany, the Netherlands, Belgium, Ireland and Luxembourg; Norway and
-- Sweden corrected from the 2022 exchange rate to November 2026's (ert_bil_eur). United Kingdom: its legal minimum wage
-- (National Living Wage, GBP 12.71 an hour from April 2026) compared hour for hour with the SMIC.
update public.pricing_config p set min_daily_cents = v.min_daily::jsonb, updated_at = now()
from (values
  ('DK', '{"cat":1510,"dogSmall":1600,"dogMedium":1960,"dogLarge":2310,"dogXL":3020}'),
  ('NO', '{"cat":1440,"dogSmall":1530,"dogMedium":1870,"dogLarge":2210,"dogXL":2890}'),
  ('GB', '{"cat":1080,"dogSmall":1140,"dogMedium":1390,"dogLarge":1650,"dogXL":2150}'),
  ('FI', '{"cat":1030,"dogSmall":1090,"dogMedium":1330,"dogLarge":1570,"dogXL":2050}'),
  ('SE', '{"cat":1000,"dogSmall":1060,"dogMedium":1300,"dogLarge":1530,"dogXL":2000}'),
  ('AT', '{"cat":940,"dogSmall":1000,"dogMedium":1220,"dogLarge":1440,"dogXL":1880}'),
  ('IT', '{"cat":680,"dogSmall":720,"dogMedium":880,"dogLarge":1040,"dogXL":1370}')
) as v (country, min_daily)
where p.country = v.country;
