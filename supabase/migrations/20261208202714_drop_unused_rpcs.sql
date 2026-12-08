-- Functions no app version calls any more (code audit of 08/12/2026). Functions only: no table or column is dropped.
--   sitter_booked_days: replaced by sitter_day_loads (agenda Pro), the app reads only that one.
--   request_payout: in-house payout request from before Stripe Connect; transfers go through stripe-jobs.
--   pro_claim_second_month: the second Pro month offered was withdrawn on 07/12/2026; the webhook no longer calls it.
drop function if exists public.sitter_booked_days(uuid[]);
drop function if exists public.request_payout();
drop function if exists public.pro_claim_second_month(uuid);
