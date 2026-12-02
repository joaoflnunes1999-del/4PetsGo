-- A cancelled mission also closes its request (founder's request 02/12/2026: "Annuler la mission"): both apps
-- then show it as cancelled, and the Owner no longer sees "Payer". The Pet Sitter's days are free again.
create or replace function private.request_follows_mission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    update public.booking_requests set status = 'cancelled' where id = new.request_id and status = 'locked';
  end if;
  return new;
end;
$$;

create trigger z20_request_follows_mission
  after update of status on public.missions
  for each row execute function private.request_follows_mission();
