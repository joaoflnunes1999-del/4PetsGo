-- Founder's decision of 30/12/2026: 4PetsGo serves only the European Union and Switzerland (Liechtenstein served as
-- Switzerland). Norway and the United Kingdom close to new members (COUNTRY_NOT_OPEN); their configuration rows stay
-- (no member was there when they closed).
update public.pricing_config set open = false where country in ('GB', 'NO');
