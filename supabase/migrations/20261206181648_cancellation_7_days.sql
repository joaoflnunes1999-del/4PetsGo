-- New cancellation brackets (founder's decision, 06/12/2026), for every service (boarding, home visit, walk):
--   more than 7 days before the start → 100 % refunded · 7 to 3 days → 75 % · 72 h to 24 h → 50 % · under 24 h → 0 %.
-- Unchanged: the Pet Sitter who cancels refunds everything; 4PetsGo keeps its service fee when the Owner cancels
-- (an Owner Club member gets it back); the Pet Sitter may waive the cancellation fee.
create or replace function private.cancellation_refund_rate(p_hours_before_start numeric)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when p_hours_before_start > 7 * 24 then 1.0
    when p_hours_before_start >= 72 then 0.75
    when p_hours_before_start >= 24 then 0.5
    else 0
  end;
$$;
