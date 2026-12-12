-- Founder's decision of 12/12/2026: all of Portugal opens to new members, like France (prices, euro, addresses and
-- postal codes were already configured). Switzerland stays limited to the 50 km zone around Viry.
update public.pricing_config set open = true where country = 'PT';
