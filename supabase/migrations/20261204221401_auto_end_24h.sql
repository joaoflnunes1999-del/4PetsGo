-- Visits and walks: without the Owner's answer, the mission ends by itself 24 hours (not 48) after the Pet Sitter's
-- « Terminer la mission » (founder's decision of 04/12/2026).
create or replace function private.auto_end_missions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m record;
  v_count integer := 0;
begin
  for v_m in
    select m.id, m.finish_reason from public.missions m
     where m.status = 'in_progress' and m.finish_requested_at is not null and m.finish_requested_at <= now() - interval '24 hours'
     for update of m skip locked
  loop
    perform private.settle_mission_end(v_m.id, v_m.finish_reason);
    perform private.log_event(v_m.id, 'auto_ended');
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke execute on function private.auto_end_missions() from public, anon, authenticated;
