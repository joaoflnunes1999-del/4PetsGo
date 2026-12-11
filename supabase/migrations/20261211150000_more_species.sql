-- More animals (founder's decision of 11/12/2026, « comme Animalin »): rabbits and rodents, birds, fish and reptiles,
-- besides dogs and cats. Every animal but a dog is priced like a cat (the « cat » size of the price grid, founder's
-- choice); dogs alone have walks. Pet Sitters already registered accept the new animals « d'office » (founder's
-- choice) and can turn them off in their profile. The server now also refuses a request to a Pet Sitter who does
-- not accept one of its animals (it was checked by the app only).

alter table public.pets drop constraint pets_species_check;
alter table public.pets add constraint pets_species_check
  check (species in ('dog', 'cat', 'rodent', 'bird', 'fish', 'reptile'));
alter table public.breeds drop constraint breeds_species_check;
alter table public.breeds add constraint breeds_species_check
  check (species in ('dog', 'cat', 'rodent', 'bird', 'fish', 'reptile'));
alter table public.sitter_profiles drop constraint sitter_profiles_accepted_species_check;
alter table public.sitter_profiles add constraint sitter_profiles_accepted_species_check
  check (accepted_species <@ array['dog', 'cat', 'rodent', 'bird', 'fish', 'reptile']::text[] and cardinality(accepted_species) > 0);

-- Weight first for a dog; every other animal is priced like a cat (mirrors pricing.ts sizeCategoryFor).
create or replace function private.size_category(p_species text, p_weight numeric, p_breed_size text default null)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_species <> 'dog' then 'cat'
    when p_weight is null then coalesce(nullif(p_breed_size, 'cat'), 'dogMedium')
    when p_weight < 10 then 'dogSmall'
    when p_weight < 25 then 'dogMedium'
    when p_weight < 40 then 'dogLarge'
    else 'dogXL'
  end;
$$;

-- Kinds of the new animals (same ids as src/features/pets/breeds.ts; « Autre … » first).
insert into public.breeds (id, species, name, typical_size, sort_order) values
  ('rodent-other', 'rodent', 'Autre rongeur', 'cat', 0),
  ('rodent-lapin', 'rodent', 'Lapin', 'cat', 100),
  ('rodent-lapin-nain', 'rodent', 'Lapin nain', 'cat', 100),
  ('rodent-cochon-inde', 'rodent', 'Cochon d’Inde', 'cat', 100),
  ('rodent-hamster', 'rodent', 'Hamster', 'cat', 100),
  ('rodent-rat', 'rodent', 'Rat', 'cat', 100),
  ('rodent-souris', 'rodent', 'Souris', 'cat', 100),
  ('rodent-gerbille', 'rodent', 'Gerbille', 'cat', 100),
  ('rodent-chinchilla', 'rodent', 'Chinchilla', 'cat', 100),
  ('rodent-octodon', 'rodent', 'Octodon', 'cat', 100),
  ('rodent-furet', 'rodent', 'Furet', 'cat', 100),
  ('bird-other', 'bird', 'Autre oiseau', 'cat', 0),
  ('bird-perruche', 'bird', 'Perruche', 'cat', 100),
  ('bird-perroquet', 'bird', 'Perroquet', 'cat', 100),
  ('bird-calopsitte', 'bird', 'Calopsitte', 'cat', 100),
  ('bird-inseparable', 'bird', 'Inséparable', 'cat', 100),
  ('bird-canari', 'bird', 'Canari', 'cat', 100),
  ('bird-diamant', 'bird', 'Diamant mandarin', 'cat', 100),
  ('bird-poule', 'bird', 'Poule', 'cat', 100),
  ('fish-other', 'fish', 'Autres poissons', 'cat', 0),
  ('fish-poisson-rouge', 'fish', 'Poisson rouge', 'cat', 100),
  ('fish-combattant', 'fish', 'Combattant (betta)', 'cat', 100),
  ('fish-eau-douce', 'fish', 'Aquarium d’eau douce', 'cat', 100),
  ('fish-marin', 'fish', 'Aquarium marin', 'cat', 100),
  ('fish-bassin', 'fish', 'Poissons de bassin', 'cat', 100),
  ('reptile-other', 'reptile', 'Autre reptile', 'cat', 0),
  ('reptile-tortue-terre', 'reptile', 'Tortue de terre', 'cat', 100),
  ('reptile-tortue-eau', 'reptile', 'Tortue d’eau', 'cat', 100),
  ('reptile-gecko', 'reptile', 'Gecko', 'cat', 100),
  ('reptile-pogona', 'reptile', 'Pogona', 'cat', 100),
  ('reptile-cameleon', 'reptile', 'Caméléon', 'cat', 100),
  ('reptile-iguane', 'reptile', 'Iguane', 'cat', 100),
  ('reptile-serpent-bles', 'reptile', 'Serpent des blés', 'cat', 100),
  ('reptile-python', 'reptile', 'Python royal', 'cat', 100)
on conflict (id) do nothing;

-- « Oui, d'office »: every registered Pet Sitter accepts the new animals, priced with their cat rate.
update public.sitter_profiles
set accepted_species = array(select distinct unnest(accepted_species || array['cat', 'rodent', 'bird', 'fish', 'reptile']::text[])),
    accepted_sizes = case when 'cat' = any (accepted_sizes) then accepted_sizes else array_append(accepted_sizes, 'cat') end;

-- A request reaches only Pet Sitters who accept every one of its animals.
create or replace function private.thread_sitter_accepts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.request_pets rp
    join public.pets p on p.id = rp.pet_id
    join public.sitter_profiles s on s.id = new.sitter_id
    where rp.request_id = new.request_id and not (p.species = any (s.accepted_species))
  ) then
    raise exception 'SITTER_SPECIES_NOT_ACCEPTED';
  end if;
  return new;
end;
$$;
revoke all on function private.thread_sitter_accepts() from public, anon, authenticated;

drop trigger if exists a11_sitter_accepts on public.negotiation_threads;
create trigger a11_sitter_accepts before insert on public.negotiation_threads
  for each row execute function private.thread_sitter_accepts();
