-- Contrat de garde: only a PDF made in the app; nothing on the server, the hand-over has no extra gate, and the
-- animal's identification number stays private (pet_care.microchip), never a public column of pets.
do $$
begin
  assert to_regclass('public.mission_contracts') is null, 'no contract table';
  assert not exists (select 1 from pg_trigger where tgname = 'a20_contract_before_handover'), 'no hand-over gate';
  assert not exists (select 1 from information_schema.columns where table_name = 'pets' and column_name = 'identification_number');
  assert exists (select 1 from information_schema.columns where table_name = 'pet_care' and column_name = 'microchip');
  raise notice 'contract: PDF only, nothing on the server, identification number private';
end $$;
