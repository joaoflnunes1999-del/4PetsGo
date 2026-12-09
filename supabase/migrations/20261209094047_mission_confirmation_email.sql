-- Mission confirmation e-mail (founder's request, 09/12/2026): once the Owner's payment confirms a mission, both
-- parties receive an e-mail with the mission, the other party's address and, for the Owner of a boarding, what to
-- bring. The Stripe webhook (service role) reads everything it needs here, in one call; nobody else can.
create or replace function public.mission_confirmation_details(p_mission_id uuid)
returns jsonb
language plpgsql
-- Volatile: an RPC called through the API must be (check_request counts it; 405 otherwise).
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.missions;
  v_r public.booking_requests;
begin
  select * into v_m from public.missions where id = p_mission_id;
  if not found then raise exception 'MISSION_NOT_FOUND'; end if;
  if v_m.status not in ('confirmed', 'in_progress') then raise exception 'MISSION_NOT_CONFIRMED'; end if;
  select * into v_r from public.booking_requests where id = v_m.request_id;
  return jsonb_build_object(
    'request_id', v_m.request_id,
    'owner_id', v_m.owner_id,
    'service', v_r.service,
    'start_date', v_m.start_date,
    'end_date', v_m.end_date,
    'days', v_r.days,
    'trial_date', v_m.trial_date,
    'pets', coalesce((
      select jsonb_agg(p.name order by p.name)
      from public.request_pets rp join public.pets p on p.id = rp.pet_id
      where rp.request_id = v_m.request_id), '[]'::jsonb),
    'owner', private.mission_party(v_m.owner_id),
    'sitter', private.mission_party(v_m.sitter_id)
  );
end $$;

-- One party: where to write (e-mail, language) and the private address the other party receives.
create or replace function private.mission_party(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'email', u.email,
    'first_name', p.first_name,
    'handle', p.handle,
    'language', p.language,
    'country', p.country,
    'deleted', p.deleted_at is not null,
    'address', (select jsonb_build_object('street', a.street, 'postal_code', a.postal_code, 'town', a.town, 'country', a.country)
                from public.member_addresses a where a.member_id = p.id)
  )
  from public.profiles p left join auth.users u on u.id = p.id
  where p.id = p_id
$$;

revoke execute on function public.mission_confirmation_details(uuid) from public, anon, authenticated;
grant execute on function public.mission_confirmation_details(uuid) to service_role;
revoke execute on function private.mission_party(uuid) from public, anon, authenticated;
