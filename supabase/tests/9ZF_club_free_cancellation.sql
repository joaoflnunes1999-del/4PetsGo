-- Owner Club cancellation (founder's decision, 09/12/2026): a member is refunded 100 % of the service price up to 24 h
-- before the start and 25 % under 24 h; 4PetsGo keeps its fee; the Pet Sitter gets no cancellation fee before 24 h.
do $$
begin
  assert private.cancellation_refund_rate(25, true) = 1.0, 'club, 25 h: 100 %';
  assert private.cancellation_refund_rate(24, true) = 1.0, 'club, 24 h: 100 %';
  assert private.cancellation_refund_rate(23, true) = 0.25, 'club, 23 h: 25 %';
  assert private.cancellation_refund_rate(0, true) = 0.25, 'club, at the start: 25 %';
  assert private.cancellation_refund_rate(8 * 24, false) = 1.0
     and private.cancellation_refund_rate(100, false) = 0.75
     and private.cancellation_refund_rate(30, false) = 0.5
     and private.cancellation_refund_rate(23, false) = 0, 'everyone else: unchanged brackets';
  raise notice 'club cancellation: 100 %% up to 24 h, then 25 %%, fee kept; others unchanged';
end $$;
