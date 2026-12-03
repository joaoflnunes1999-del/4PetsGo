-- Town of the Pet Sitter's address (founder's request, 03/12/2026: « 74580 » must read « Viry », not the nearest
-- listed city, Annecy). Public like the city: a town name, never the address; cleaned like every text a member writes.
alter table public.sitter_profiles add column town text check (town is null or char_length(town) between 1 and 80);

drop trigger a00_sanitize on public.sitter_profiles;
create trigger a00_sanitize before insert or update on public.sitter_profiles
  for each row execute function private.sanitize_row('bio:multi', 'home:json', 'town:line');
