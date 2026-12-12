import type { SizeCategory, Species } from '@/domain/types';
import { BREED_IMAGES } from './breedImages';

/**
 * Central breed library (PRD §3.2). Becomes the `breeds` table + Storage bucket in phase 2,
 * so images can be added/replaced without touching pet profiles.
 * `image`: the studio photo of the breed (white background, 1:1, `assets/images/breeds`, made with Canva AI on
 * 11-12/12/2026); without one (« Croisé », « Autre … ») the UI shows the generic visual of the species.
 * Reptiles also hold amphibians, insects and spiders (axolotl, frog, stick insect, tarantula: founder's choice of
 * 12/12/2026), the nearest group of the app.
 */
export type Breed = {
  id: string;
  species: Species;
  name: string;
  typicalSize?: SizeCategory;
  image?: number;
};

export const GENERIC_BREED_ID: Record<Species, string> = {
  dog: 'dog-mixed',
  cat: 'cat-mixed',
  rodent: 'rodent-other',
  bird: 'bird-other',
  fish: 'fish-other',
  reptile: 'reptile-other',
};

const dog = (id: string, name: string, typicalSize: SizeCategory): Breed => ({ id: `dog-${id}`, species: 'dog', name, typicalSize });
const cat = (id: string, name: string): Breed => ({ id: `cat-${id}`, species: 'cat', name, typicalSize: 'cat' });
/** Rabbits and rodents, birds, fish and reptiles: a kind rather than a breed, priced like a cat. */
const kind = (species: Species, id: string, name: string): Breed => ({ id: `${species}-${id}`, species, name, typicalSize: 'cat' });

const LIBRARY: readonly Breed[] = [
  { id: 'dog-mixed', species: 'dog', name: 'Croisé / race inconnue' },
  dog('beagle', 'Beagle', 'dogMedium'),
  dog('berger-allemand', 'Berger allemand', 'dogLarge'),
  dog('berger-australien', 'Berger australien', 'dogMedium'),
  dog('berger-blanc-suisse', 'Berger blanc suisse', 'dogLarge'),
  dog('bichon-frise', 'Bichon frisé', 'dogSmall'),
  dog('bichon-maltais', 'Bichon maltais', 'dogSmall'),
  dog('border-collie', 'Border collie', 'dogMedium'),
  dog('bouledogue-francais', 'Bouledogue français', 'dogSmall'),
  dog('bouvier-bernois', 'Bouvier bernois', 'dogXL'),
  dog('boxer', 'Boxer', 'dogLarge'),
  dog('cavalier-king-charles', 'Cavalier King Charles', 'dogSmall'),
  dog('chihuahua', 'Chihuahua', 'dogSmall'),
  dog('cocker-anglais', 'Cocker anglais', 'dogMedium'),
  dog('dalmatien', 'Dalmatien', 'dogLarge'),
  dog('doberman', 'Dobermann', 'dogLarge'),
  dog('epagneul-breton', 'Épagneul breton', 'dogMedium'),
  dog('golden-retriever', 'Golden retriever', 'dogLarge'),
  dog('husky', 'Husky sibérien', 'dogLarge'),
  dog('jack-russell', 'Jack Russell terrier', 'dogSmall'),
  dog('labrador', 'Labrador retriever', 'dogLarge'),
  dog('malinois', 'Berger belge malinois', 'dogLarge'),
  dog('montagne-pyrenees', 'Montagne des Pyrénées', 'dogXL'),
  dog('pinscher-nain', 'Pinscher nain', 'dogSmall'),
  dog('rottweiler', 'Rottweiler', 'dogXL'),
  dog('saint-bernard', 'Saint-bernard', 'dogXL'),
  dog('shiba-inu', 'Shiba inu', 'dogMedium'),
  dog('shih-tzu', 'Shih tzu', 'dogSmall'),
  dog('spitz-nain', 'Spitz nain (Loulou de Poméranie)', 'dogSmall'),
  dog('staffordshire', 'Staffordshire bull terrier', 'dogMedium'),
  dog('teckel', 'Teckel', 'dogSmall'),
  dog('caniche', 'Caniche', 'dogSmall'),
  dog('yorkshire', 'Yorkshire terrier', 'dogSmall'),
  dog('dogue-allemand', 'Dogue allemand', 'dogXL'),
  dog('cane-corso', 'Cane corso', 'dogXL'),
  dog('bulldog-anglais', 'Bulldog anglais', 'dogMedium'),
  dog('carlin', 'Carlin', 'dogSmall'),
  dog('bull-terrier', 'Bull terrier', 'dogMedium'),
  dog('westie', 'West Highland white terrier', 'dogSmall'),
  dog('schnauzer-nain', 'Schnauzer nain', 'dogSmall'),
  dog('coton-tulear', 'Coton de Tuléar', 'dogSmall'),
  dog('lhassa-apso', 'Lhassa apso', 'dogSmall'),
  dog('berger-shetland', 'Berger des Shetland', 'dogSmall'),
  dog('corgi', 'Welsh corgi', 'dogMedium'),
  dog('samoyede', 'Samoyède', 'dogLarge'),
  dog('akita-inu', 'Akita inu', 'dogLarge'),
  dog('braque-allemand', 'Braque allemand', 'dogLarge'),
  dog('setter-irlandais', 'Setter irlandais', 'dogLarge'),
  dog('beauceron', 'Beauceron', 'dogLarge'),
  dog('terre-neuve', 'Terre-neuve', 'dogXL'),
  dog('american-staffordshire', 'American Staffordshire terrier', 'dogLarge'),
  { id: 'cat-mixed', species: 'cat', name: 'Européen / race inconnue' },
  cat('abyssin', 'Abyssin'),
  cat('bengal', 'Bengal'),
  cat('british-shorthair', 'British shorthair'),
  cat('chartreux', 'Chartreux'),
  cat('exotic-shorthair', 'Exotic shorthair'),
  cat('maine-coon', 'Maine coon'),
  cat('norvegien', 'Chat des forêts norvégiennes'),
  cat('persan', 'Persan'),
  cat('ragdoll', 'Ragdoll'),
  cat('sacre-birmanie', 'Sacré de Birmanie'),
  cat('scottish-fold', 'Scottish fold'),
  cat('siamois', 'Siamois'),
  cat('sibérien', 'Sibérien'),
  cat('sphynx', 'Sphynx'),
  cat('bleu-russe', 'Bleu russe'),
  cat('angora-turc', 'Angora turc'),
  cat('burmese', 'Burmese'),
  cat('devon-rex', 'Devon rex'),
  cat('oriental', 'Oriental'),
  cat('savannah', 'Savannah'),
  cat('somali', 'Somali'),
  cat('himalayen', 'Himalayen'),
  kind('rodent', 'other', 'Autre rongeur'),
  kind('rodent', 'lapin', 'Lapin'),
  kind('rodent', 'lapin-nain', 'Lapin nain'),
  kind('rodent', 'cochon-inde', 'Cochon d’Inde'),
  kind('rodent', 'hamster', 'Hamster'),
  kind('rodent', 'rat', 'Rat'),
  kind('rodent', 'souris', 'Souris'),
  kind('rodent', 'gerbille', 'Gerbille'),
  kind('rodent', 'chinchilla', 'Chinchilla'),
  kind('rodent', 'octodon', 'Octodon'),
  kind('rodent', 'furet', 'Furet'),
  kind('bird', 'other', 'Autre oiseau'),
  kind('bird', 'perruche', 'Perruche'),
  kind('bird', 'perroquet', 'Perroquet'),
  kind('bird', 'calopsitte', 'Calopsitte'),
  kind('bird', 'inseparable', 'Inséparable'),
  kind('bird', 'canari', 'Canari'),
  kind('bird', 'diamant', 'Diamant mandarin'),
  kind('bird', 'poule', 'Poule'),
  kind('bird', 'canard', 'Canard'),
  kind('bird', 'caille', 'Caille'),
  kind('fish', 'other', 'Autres poissons'),
  kind('fish', 'poisson-rouge', 'Poisson rouge'),
  kind('fish', 'combattant', 'Combattant (betta)'),
  kind('fish', 'eau-douce', 'Aquarium d’eau douce'),
  kind('fish', 'marin', 'Aquarium marin'),
  kind('fish', 'bassin', 'Poissons de bassin'),
  kind('reptile', 'other', 'Autre reptile'),
  kind('reptile', 'tortue-terre', 'Tortue de terre'),
  kind('reptile', 'tortue-eau', 'Tortue d’eau'),
  kind('reptile', 'gecko', 'Gecko'),
  kind('reptile', 'pogona', 'Pogona'),
  kind('reptile', 'cameleon', 'Caméléon'),
  kind('reptile', 'iguane', 'Iguane'),
  kind('reptile', 'serpent-bles', 'Serpent des blés'),
  kind('reptile', 'python', 'Python royal'),
  kind('reptile', 'axolotl', 'Axolotl'),
  kind('reptile', 'grenouille', 'Grenouille'),
  kind('reptile', 'phasme', 'Phasme'),
  kind('reptile', 'mygale', 'Mygale'),
];

const imageKey = (id: string) => id.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const BREEDS: readonly Breed[] = LIBRARY.map((b) => ({ ...b, image: BREED_IMAGES[imageKey(b.id)] }));
const byId = new Map(BREEDS.map((b) => [b.id, b]));

export function getBreed(id: string): Breed {
  const species = (Object.keys(GENERIC_BREED_ID) as Species[]).find((sp) => id.startsWith(`${sp}-`)) ?? 'dog';
  return byId.get(id) ?? byId.get(GENERIC_BREED_ID[species])!;
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/** Accent-insensitive search; generic breed always listed first. */
export function searchBreeds(species: Species, query: string): Breed[] {
  const q = normalize(query.trim());
  const list = BREEDS.filter((b) => b.species === species && (!q || normalize(b.name).includes(q)));
  return list.sort((a, b) => {
    const ga = a.id === GENERIC_BREED_ID[species] ? 0 : 1;
    const gb = b.id === GENERIC_BREED_ID[species] ? 0 : 1;
    return ga - gb || a.name.localeCompare(b.name, 'fr');
  });
}
