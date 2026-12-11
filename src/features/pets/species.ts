import type { SizeCategory, Species } from '@/domain/types';

/**
 * Every animal 4PetsGo takes care of (founder's decision of 11/12/2026: dogs and cats, plus rabbits and rodents,
 * birds, fish and reptiles). Dogs alone have sizes (the price grid by weight) and walks; every other animal is
 * priced like a cat. French texts, translated by the dictionaries.
 */
export const DOG_SIZES: readonly SizeCategory[] = ['dogSmall', 'dogMedium', 'dogLarge', 'dogXL'];

export const SPECIES: readonly Species[] = ['dog', 'cat', 'rodent', 'bird', 'fish', 'reptile'];

type Info = {
  /** « Un chien »: the choice when adding a pet. */
  one: string;
  /** « Chien »: a pet's species. */
  name: string;
  /** « Chiens »: what a Pet Sitter accepts. */
  plural: string;
  icon: 'mci:dog' | 'mci:cat' | 'mci:rabbit' | 'mci:bird' | 'mci:fish' | 'mci:turtle';
  /** Alternative text of the generic picture. */
  generic: string;
  /** Dogs and cats have breeds; the others a kind (« Cochon d'Inde », « Perruche »…). */
  breedLabel: 'Race' | 'Espèce';
};

export const SPECIES_INFO: Record<Species, Info> = {
  dog: { one: 'Un chien', name: 'Chien', plural: 'Chiens', icon: 'mci:dog', generic: 'Image générique de chien', breedLabel: 'Race' },
  cat: { one: 'Un chat', name: 'Chat', plural: 'Chats', icon: 'mci:cat', generic: 'Image générique de chat', breedLabel: 'Race' },
  rodent: { one: 'Un lapin ou rongeur', name: 'Lapin ou rongeur', plural: 'Lapins et rongeurs', icon: 'mci:rabbit', generic: 'Image générique de lapin', breedLabel: 'Espèce' },
  bird: { one: 'Un oiseau', name: 'Oiseau', plural: 'Oiseaux', icon: 'mci:bird', generic: 'Image générique d’oiseau', breedLabel: 'Espèce' },
  fish: { one: 'Des poissons', name: 'Poissons', plural: 'Poissons', icon: 'mci:fish', generic: 'Image générique de poisson', breedLabel: 'Espèce' },
  reptile: { one: 'Un reptile', name: 'Reptile', plural: 'Reptiles', icon: 'mci:turtle', generic: 'Image générique de reptile', breedLabel: 'Espèce' },
};

export const speciesIcon = (s: Species | undefined) => SPECIES_INFO[s ?? 'dog'].icon;

/** « Chiens, Chats, Oiseaux »: what a Pet Sitter accepts, in the order of SPECIES. */
export function acceptedLabel(accepted: readonly Species[], t: (s: string) => string = (s) => s): string {
  const list = SPECIES.filter((s) => accepted.includes(s)).map((s) => t(SPECIES_INFO[s].plural));
  return list.join(', ');
}

/**
 * The sizes that go with the animals a Pet Sitter accepts: the dog sizes they keep (all of them when dogs are
 * turned on again), and « cat » for every other animal, priced like a cat.
 */
export function acceptedSizesFor(species: readonly Species[], current: readonly SizeCategory[]): SizeCategory[] {
  const kept = current.filter((s) => s !== 'cat');
  const dogs = species.includes('dog') ? (kept.length ? kept : [...DOG_SIZES]) : [];
  return [...(species.some((s) => s !== 'dog') ? (['cat'] as const) : []), ...dogs];
}
