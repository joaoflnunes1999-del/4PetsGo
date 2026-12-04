-- Contrat de garde (founder's decision of 04/12/2026, replaces the in-app acceptance of the same day): 4PetsGo only
-- gives the Owner a printable PDF of the mission, pre-filled with both members' details (no phone, no e-mail), in
-- two copies to sign on paper. Nothing to keep on the server: the acceptance table, its function and the hand-over
-- gate (never switched on) are removed. The identification number stays in pet_care.microchip.
drop trigger if exists a20_contract_before_handover on public.missions;
drop function if exists private.contract_before_handover();
drop function if exists public.accept_mission_contract(uuid, text, jsonb, text, text);
drop function if exists private.clean_equipment(jsonb);
drop table if exists public.mission_contracts;
drop function if exists private.contract_required();
delete from private.app_settings where key = 'contract_required';
