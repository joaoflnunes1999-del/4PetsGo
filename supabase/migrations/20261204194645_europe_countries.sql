-- Europe (founder's decisions of 04/12/2026): 4PetsGo serves the European Union, plus Switzerland, Liechtenstein
-- (served as Switzerland, in francs), Norway, Iceland and the United Kingdom.
--  * Currency: the euro everywhere, except Switzerland (CHF).
--  * Minimum daily price per pet: France's prices × the country's minimum wage ÷ France's (rule of three, Eurostat
--    gross monthly minimum wages of 1 January 2026, France = 1 823 €), rounded to 10 cents; ⚠️ À valider for the
--    countries without a national minimum wage in euros (IT, AT, DK, FI, SE, NO, IS, GB: estimated reference wage).
--  * The walk's price per km, the fees, the commissions and the subscriptions do not change with the country: every
--    new row copies France's (km 0,37 €).
-- Same values in the app: src/features/locale/countries.ts.

alter table public.pricing_config drop constraint if exists pricing_config_country_check;
alter table public.pricing_config add constraint pricing_config_country_check check (country in ('FR', 'CH', 'LU', 'IE', 'DE', 'NL', 'BE', 'ES', 'SI', 'LT', 'PL', 'CY', 'PT', 'HR', 'GR', 'MT', 'CZ', 'SK', 'EE', 'HU', 'RO', 'LV', 'BG', 'IS', 'DK', 'GB', 'NO', 'SE', 'AT', 'FI', 'IT'));

alter table public.stripe_accounts drop constraint if exists stripe_accounts_country_check;
alter table public.stripe_accounts add constraint stripe_accounts_country_check check (country in ('FR', 'CH', 'LU', 'IE', 'DE', 'NL', 'BE', 'ES', 'SI', 'LT', 'PL', 'CY', 'PT', 'HR', 'GR', 'MT', 'CZ', 'SK', 'EE', 'HU', 'RO', 'LV', 'BG', 'IS', 'DK', 'GB', 'NO', 'SE', 'AT', 'FI', 'IT'));

insert into public.pricing_config (country, currency, min_daily_cents, km_rate_cents, owner_fee_rate, sitter_commission, pro_commission, club_owner_fee_rate)
select v.country, 'EUR', v.min_daily::jsonb, fr.km_rate_cents, fr.owner_fee_rate, fr.sitter_commission, fr.pro_commission, fr.club_owner_fee_rate
from (values
  ('LU', '{"cat":1260,"dogSmall":1330,"dogMedium":1630,"dogLarge":1930,"dogXL":2520}'),
  ('IE', '{"cat":1110,"dogSmall":1180,"dogMedium":1440,"dogLarge":1710,"dogXL":2230}'),
  ('DE', '{"cat":1090,"dogSmall":1160,"dogMedium":1410,"dogLarge":1670,"dogXL":2180}'),
  ('NL', '{"cat":1070,"dogSmall":1130,"dogMedium":1380,"dogLarge":1640,"dogXL":2140}'),
  ('BE', '{"cat":980,"dogSmall":1040,"dogMedium":1270,"dogLarge":1510,"dogXL":1970}'),
  ('ES', '{"cat":640,"dogSmall":680,"dogMedium":830,"dogLarge":980,"dogXL":1290}'),
  ('SI', '{"cat":600,"dogSmall":630,"dogMedium":770,"dogLarge":910,"dogXL":1190}'),
  ('LT', '{"cat":540,"dogSmall":570,"dogMedium":700,"dogLarge":820,"dogXL":1080}'),
  ('PL', '{"cat":530,"dogSmall":560,"dogMedium":690,"dogLarge":810,"dogXL":1060}'),
  ('CY', '{"cat":510,"dogSmall":540,"dogMedium":660,"dogLarge":780,"dogXL":1010}'),
  ('PT', '{"cat":500,"dogSmall":530,"dogMedium":650,"dogLarge":770,"dogXL":1000}'),
  ('HR', '{"cat":490,"dogSmall":520,"dogMedium":630,"dogLarge":750,"dogXL":980}'),
  ('GR', '{"cat":480,"dogSmall":510,"dogMedium":620,"dogLarge":730,"dogXL":960}'),
  ('MT', '{"cat":460,"dogSmall":490,"dogMedium":600,"dogLarge":710,"dogXL":930}'),
  ('CZ', '{"cat":430,"dogSmall":460,"dogMedium":560,"dogLarge":660,"dogXL":860}'),
  ('SK', '{"cat":430,"dogSmall":450,"dogMedium":550,"dogLarge":650,"dogXL":850}'),
  ('EE', '{"cat":410,"dogSmall":440,"dogMedium":530,"dogLarge":630,"dogXL":830}'),
  ('HU', '{"cat":390,"dogSmall":410,"dogMedium":510,"dogLarge":600,"dogXL":780}'),
  ('RO', '{"cat":370,"dogSmall":390,"dogMedium":480,"dogLarge":570,"dogXL":740}'),
  ('LV', '{"cat":360,"dogSmall":390,"dogMedium":470,"dogLarge":560,"dogXL":730}'),
  ('BG', '{"cat":290,"dogSmall":310,"dogMedium":370,"dogLarge":440,"dogXL":580}'),
  ('IS', '{"cat":1380,"dogSmall":1460,"dogMedium":1780,"dogLarge":2100,"dogXL":2750}'),
  ('DK', '{"cat":1250,"dogSmall":1320,"dogMedium":1620,"dogLarge":1910,"dogXL":2500}'),
  ('GB', '{"cat":1190,"dogSmall":1260,"dogMedium":1540,"dogLarge":1820,"dogXL":2380}'),
  ('NO', '{"cat":1000,"dogSmall":1060,"dogMedium":1300,"dogLarge":1530,"dogXL":2000}'),
  ('SE', '{"cat":980,"dogSmall":1040,"dogMedium":1270,"dogLarge":1500,"dogXL":1960}'),
  ('AT', '{"cat":930,"dogSmall":990,"dogMedium":1210,"dogLarge":1430,"dogXL":1870}'),
  ('FI', '{"cat":890,"dogSmall":940,"dogMedium":1150,"dogLarge":1350,"dogXL":1770}'),
  ('IT', '{"cat":730,"dogSmall":770,"dogMedium":940,"dogLarge":1110,"dogXL":1450}')
) as v (country, min_daily)
cross join (select * from public.pricing_config where country = 'FR') fr
on conflict (country) do update set currency = excluded.currency, min_daily_cents = excluded.min_daily_cents, updated_at = now();
