-- Owner Club: the members' service fee drops from 2 % to 1 % (founder's decision of 04/12/2026: 2 % did not make
-- the Club worth it). With a Pro Pet Sitter at 0 % commission, 1 % may not quite pay the card processing of a
-- mission; the yearly subscription covers it. Missions already paid keep the fee they paid (missions.owner_fee_cents).
alter table public.pricing_config alter column club_owner_fee_rate set default 0.01;
update public.pricing_config set club_owner_fee_rate = 0.01;
