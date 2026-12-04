-- Iceland is not served (founder's decision of 04/12/2026: Stripe does not serve it, so its Pet Sitters could not be
-- paid). 30 countries remain: the European Union, Switzerland (and Liechtenstein, served as Switzerland), Norway and
-- the United Kingdom.
delete from public.pricing_config where country = 'IS';

alter table public.pricing_config drop constraint if exists pricing_config_country_check;
alter table public.pricing_config add constraint pricing_config_country_check check (country in ('FR', 'CH', 'LU', 'IE', 'DE', 'NL', 'BE', 'ES', 'SI', 'LT', 'PL', 'CY', 'PT', 'HR', 'GR', 'MT', 'CZ', 'SK', 'EE', 'HU', 'RO', 'LV', 'BG', 'DK', 'GB', 'NO', 'SE', 'AT', 'FI', 'IT'));

alter table public.stripe_accounts drop constraint if exists stripe_accounts_country_check;
alter table public.stripe_accounts add constraint stripe_accounts_country_check check (country in ('FR', 'CH', 'LU', 'IE', 'DE', 'NL', 'BE', 'ES', 'SI', 'LT', 'PL', 'CY', 'PT', 'HR', 'GR', 'MT', 'CZ', 'SK', 'EE', 'HU', 'RO', 'LV', 'BG', 'DK', 'GB', 'NO', 'SE', 'AT', 'FI', 'IT'));
