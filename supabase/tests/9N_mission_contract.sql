-- Contrat de garde: the Owner accepts first (hand-over time, items, optional insurance), then the Pet Sitter;
-- frozen once accepted; read by the two parties only; the hand-over needs both acceptances when switched on.
create or replace function pg_temp.act(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
end $$;
do $$
declare
  v_owner text := '00000000-0000-0000-0000-0000000000a1';
  v_sitter text := '00000000-0000-0000-0000-0000000000c1';
  v_req text; v_m uuid; v_code text;
begin
  update private.app_settings set value = 'true' where key = 'contract_required';
  perform pg_temp.act(v_owner); set local role authenticated;
  v_req := public.create_booking_request(array['00000000-0000-0000-0000-00000000f001']::uuid[], 'boarding', current_date + 173, 3,
    array[v_sitter]::uuid[], 9000);
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  perform public.respond_to_offer(v_req, v_sitter::uuid, 'accept');
  select id into v_m from public.missions where request_id = v_req;
  reset role; perform pg_temp.act(v_owner); set local role authenticated;
  perform public.confirm_mission(v_m);
  v_code := public.get_dropoff_code(v_m);

  -- No hand-over before the contract.
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  begin perform public.enter_dropoff_code(v_m, v_code); assert false, 'hand-over without contract';
  exception when raise_exception then assert sqlerrm = 'CONTRACT_REQUIRED', sqlerrm; end;
  -- The Pet Sitter cannot accept before the Owner.
  begin perform public.accept_mission_contract(v_m); assert false, 'sitter first';
  exception when raise_exception then assert sqlerrm = 'CONTRACT_OWNER_FIRST', sqlerrm; end;

  -- The Owner needs a hand-over time; then accepts with cleaned items and optional insurance.
  reset role; perform pg_temp.act(v_owner); set local role authenticated;
  begin perform public.accept_mission_contract(v_m, null); assert false, 'no window';
  exception when raise_exception then assert sqlerrm = 'HANDOVER_WINDOW_REQUIRED'; end;
  perform public.accept_mission_contract(v_m, '18-20', '[{"name":"  Panier <b>bleu</b> ","qty":1},{"name":"Croquettes","qty":500},{"name":"","qty":1}]', 'MAIF', 'A-123');
  assert (select equipment from public.mission_contracts where mission_id = v_m)
         = '[{"name":"Panier bleu","qty":1},{"name":"Croquettes","qty":99}]'::jsonb, 'items cleaned';
  begin perform public.accept_mission_contract(v_m, '08-10'); assert false, 'frozen';
  exception when raise_exception then assert sqlerrm = 'CONTRACT_ALREADY_ACCEPTED'; end;
  -- Members cannot write the table directly.
  begin
    update public.mission_contracts set handover_window = '08-10' where mission_id = v_m;
    assert false, 'direct write';
  exception when insufficient_privilege then null;
  end;

  -- A stranger sees nothing.
  reset role; perform pg_temp.act('00000000-0000-0000-0000-0000000000c2'); set local role authenticated;
  assert (select count(*) from public.mission_contracts where mission_id = v_m) = 0, 'stranger';

  -- The Pet Sitter accepts (insurance optional), then the hand-over works.
  reset role; perform pg_temp.act(v_sitter); set local role authenticated;
  perform public.accept_mission_contract(v_m);
  assert (select sitter_accepted_at is not null and sitter_insurer is null from public.mission_contracts where mission_id = v_m);
  assert public.enter_dropoff_code(v_m, v_code) = 'started', 'hand-over after both';
  begin perform public.accept_mission_contract(v_m); assert false, 'closed after hand-over';
  exception when raise_exception then assert sqlerrm = 'CONTRACT_CLOSED'; end;
  reset role;

  -- A pet's identification number: letters, digits, spaces, dots and hyphens only.
  update public.pets set identification_number = '250 26 9600 123 456' where id = '00000000-0000-0000-0000-00000000f001';
  begin
    update public.pets set identification_number = '<script>' where id = '00000000-0000-0000-0000-00000000f001';
    assert false, 'bad id number';
  exception when check_violation then null;
  end;
  update private.app_settings set value = 'false' where key = 'contract_required';
  raise notice 'contract: owner then sitter, frozen, parties only, hand-over needs both, pet id number checked';
end $$;
