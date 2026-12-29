-- Owner service fee: 10 % instead of 5 %, and 2 % instead of 1 % for Owner Club members (founder's decision of
-- 29/12/2026: still five times less for members, and 2 % pays a standard European card's processing from about 53 €
-- even with a Pro Pet Sitter at 0 % commission). Every amount (checkout quote, confirmation, refunds) reads
-- pricing_config at payment time; missions already paid keep the fee they paid.
alter table public.pricing_config alter column club_owner_fee_rate set default 0.02;
update public.pricing_config set owner_fee_rate = 0.10, club_owner_fee_rate = 0.02;
