-- Care sheet: known allergies, health conditions and other medical information / special care (founder's request,
-- 02/12/2026), next to the vet, microchip and usual medication. Same privacy as the rest of pet_care: the Owner,
-- and the Pet Sitter of a confirmed mission while it runs (policy pet_care_read).
alter table public.pet_care
  add column allergies text check (char_length(allergies) <= 1000),
  add column health_conditions text check (char_length(health_conditions) <= 1000),
  add column special_care text check (char_length(special_care) <= 2000);

drop trigger a00_sanitize on public.pet_care;
create trigger a00_sanitize before insert or update on public.pet_care
  for each row execute function private.sanitize_row(
    'vet_name:line', 'vet_phone:line', 'vet_address:multi', 'microchip:line', 'medications:json',
    'allergies:multi', 'health_conditions:multi', 'special_care:multi');
