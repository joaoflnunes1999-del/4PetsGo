import type { HomeDetails, SitterProfile, SitterService, SizeCategory, StayRecord } from '@/domain/types';
import { MIN_DAILY_PRICE } from '@/features/pricing/config';

import { getCity } from './cities';
import { ownerHandle } from '@/features/owners/handle';

/**
 * Demo Pet Sitters for phase 1 (local data only). Removed in phase 2 when real sitters sign up.
 * Daily rates are expressed as a markup on the country minimum so they always respect the floor.
 */
const ALL_SIZES: SizeCategory[] = ['cat', 'dogSmall', 'dogMedium', 'dogLarge', 'dogXL'];

function rates(cityId: string, markup: number, sizes: SizeCategory[] = ALL_SIZES) {
  const grid = MIN_DAILY_PRICE[getCity(cityId).country];
  const out: Partial<Record<SizeCategory, number>> = {};
  for (const s of sizes) out[s] = Math.round((grid[s] * markup) / 10) * 10;
  return out;
}

function near(cityId: string, dLatKm: number, dLngKm: number) {
  const c = getCity(cityId);
  return { lat: c.lat + dLatKm * 0.009, lng: c.lng + dLngKm * 0.013 };
}

/**
 * Deterministic demo history: for each service and accepted size, `completedMissions`-based count of past
 * stays (max 6) priced around the sitter's own rate (−5 % … +15 %), one every ~9 days back from 15/11/2026.
 */
function demoStays(services: SitterService[], missions: number, seed: number): StayRecord[] {
  const out: StayRecord[] = [];
  const count = Math.min(6, missions);
  services.forEach((svc, si) => {
    const units: [SizeCategory, number][] =
      svc.type === 'dogWalking'
        ? (['dogSmall', 'dogMedium', 'dogLarge', 'dogXL'] as SizeCategory[]).map((z) => [z, svc.walkPrice ?? 0])
        : (Object.entries(svc.dailyRates ?? {}) as [SizeCategory, number][]);
    units.forEach(([size, base], zi) => {
      for (let k = 0; k < count; k++) {
        const wobble = ((seed * 7 + si * 5 + zi * 3 + k * 11) % 21) / 100 - 0.05; // −5 % … +15 %
        const day = new Date(Date.UTC(2026, 10, 15) - (k * 9 + zi + si) * 86_400_000);
        out.push({ service: svc.type, size, unitPriceCents: Math.round((base * (1 + wobble)) / 10) * 10, endedAt: day.toISOString().slice(0, 10) });
      }
    });
  });
  return out;
}

const apartment = (m2: number, extra: Partial<HomeDetails> = {}): HomeDetails => ({
  housing: 'apartment',
  surfaceM2: m2,
  balcony: true,
  garden: 'none',
  children: false,
  canSeparate: true,
  ...extra,
});

const house = (m2: number, extra: Partial<HomeDetails> = {}): HomeDetails => ({
  housing: 'house',
  surfaceM2: m2,
  balcony: false,
  garden: 'fenced',
  children: false,
  canSeparate: true,
  ...extra,
});

type Seed = Omit<SitterProfile, 'location' | 'avatarSeed' | 'certifications' | 'unavailableDates' | 'handle'> &
  Partial<Pick<SitterProfile, 'certifications' | 'unavailableDates'>> & { offset: [number, number] };

const seeds: Seed[] = [
  {
    id: 'sitter-camille',
    firstName: 'Camille',
    age: 34,
    cityId: 'paris',
    offset: [1.2, -0.8],
    radiusKm: 10,
    bio: 'Ancienne auxiliaire vétérinaire, je garde chiens et chats dans mon appartement lumineux du 11ᵉ. Habituée aux traitements oraux et aux animaux âgés.',
    experienceYears: 8,
    acceptedSpecies: ['dog', 'cat'],
    acceptedSizes: ['cat', 'dogSmall', 'dogMedium'],
    services: [
      { type: 'boarding', dailyRates: rates('paris', 1.6, ['cat', 'dogSmall', 'dogMedium']) },
      { type: 'homeVisits', dailyRates: rates('paris', 1.4, ['cat', 'dogSmall', 'dogMedium']) },
    ],
    home: apartment(68, { residentAnimals: 'Une chatte de 9 ans, très calme' }),
    certifications: [{ name: 'ACACED', country: 'FR', status: 'pending' }],
    pawPoints: 3240,
    completedMissions: 96,
    rating: 4.9,
    reviewCount: 71,
    identityVerified: true,
    joinedAt: '2024-02-11',
  },
  {
    id: 'sitter-yanis',
    firstName: 'Yanis',
    age: 22,
    cityId: 'paris',
    offset: [-2.4, 2.1],
    radiusKm: 15,
    bio: 'Étudiant en STAPS et grand sportif : promenades longues, jeux, chiens énergiques bienvenus. Bois de Vincennes à 5 minutes.',
    experienceYears: 3,
    acceptedSpecies: ['dog'],
    acceptedSizes: ['dogSmall', 'dogMedium', 'dogLarge', 'dogXL'],
    services: [
      { type: 'dogWalking', walkPrice: 1500, walkDurationsMin: [30, 60, 90], maxDogs: 3 },
      { type: 'homeVisits', dailyRates: rates('paris', 1.3, ['dogSmall', 'dogMedium', 'dogLarge', 'dogXL']) },
    ],
    pawPoints: 820,
    completedMissions: 24,
    rating: 4.7,
    reviewCount: 19,
    identityVerified: true,
    joinedAt: '2025-05-02',
  },
  {
    id: 'sitter-ines',
    firstName: 'Inès',
    age: 41,
    cityId: 'paris',
    offset: [3.5, 4.2],
    radiusKm: 20,
    bio: 'Maison avec grand jardin clos à Montreuil. Je n’accueille qu’un animal à la fois pour qu’il ait toute mon attention.',
    experienceYears: 5,
    acceptedSpecies: ['dog', 'cat'],
    acceptedSizes: ALL_SIZES,
    services: [
      { type: 'boarding', dailyRates: rates('paris', 1.8) },
      { type: 'dogWalking', walkPrice: 1800, walkDurationsMin: [60], maxDogs: 1 },
    ],
    home: house(120, { children: true, residentAnimals: 'Aucun' }),
    pawPoints: 1720,
    completedMissions: 52,
    rating: 4.8,
    reviewCount: 40,
    identityVerified: true,
    joinedAt: '2024-09-19',
  },
  {
    id: 'sitter-lea',
    firstName: 'Léa',
    age: 27,
    cityId: 'paris',
    offset: [0.4, 1.1],
    radiusKm: 8,
    bio: 'Nouvelle sur 4PetsGo, mais j’ai grandi avec des chats et des lapins. Télétravail à temps plein : votre animal ne restera jamais seul.',
    experienceYears: 1,
    acceptedSpecies: ['cat', 'dog'],
    acceptedSizes: ['cat', 'dogSmall'],
    services: [
      { type: 'boarding', dailyRates: rates('paris', 1.2, ['cat', 'dogSmall']) },
      { type: 'homeVisits', dailyRates: rates('paris', 1.1, ['cat', 'dogSmall']) },
    ],
    home: apartment(45, { balcony: false }),
    pawPoints: 20,
    completedMissions: 0,
    reviewCount: 0,
    identityVerified: true,
    joinedAt: '2026-11-10',
  },
  {
    id: 'sitter-marc',
    firstName: 'Marc',
    age: 46,
    cityId: 'paris',
    offset: [-4.8, -3.2],
    radiusKm: 25,
    bio: 'Éducateur canin diplômé. Chiens réactifs ou anxieux : je prends le temps de faire connaissance avant chaque garde.',
    experienceYears: 12,
    acceptedSpecies: ['dog'],
    acceptedSizes: ['dogMedium', 'dogLarge', 'dogXL'],
    services: [
      { type: 'boarding', dailyRates: rates('paris', 2.2, ['dogMedium', 'dogLarge', 'dogXL']) },
      { type: 'dogWalking', walkPrice: 2500, walkDurationsMin: [45, 90], maxDogs: 2 },
    ],
    home: house(160, { garden: 'fenced' }),
    certifications: [{ name: 'ACACED', country: 'FR', status: 'verified' }],
    pawPoints: 2480,
    completedMissions: 70,
    rating: 4.6,
    reviewCount: 55,
    identityVerified: true,
    unavailableDates: ['2026-12-24', '2026-12-25', '2026-12-26'],
    joinedAt: '2023-12-01',
  },
  {
    id: 'sitter-sarah',
    firstName: 'Sarah',
    age: 31,
    cityId: 'lyon',
    offset: [0.8, 0.5],
    radiusKm: 12,
    bio: 'Appartement à la Croix-Rousse, parc à deux pas. Spécialiste des chats craintifs.',
    experienceYears: 4,
    acceptedSpecies: ['cat', 'dog'],
    acceptedSizes: ['cat', 'dogSmall'],
    services: [
      { type: 'boarding', dailyRates: rates('lyon', 1.5, ['cat', 'dogSmall']) },
      { type: 'homeVisits', dailyRates: rates('lyon', 1.3, ['cat', 'dogSmall']) },
    ],
    home: apartment(72),
    pawPoints: 640,
    completedMissions: 21,
    rating: 4.9,
    reviewCount: 17,
    identityVerified: true,
    joinedAt: '2025-03-14',
  },
  {
    id: 'sitter-hugo',
    firstName: 'Hugo',
    age: 38,
    cityId: 'lyon',
    offset: [-2.5, 3],
    radiusKm: 20,
    bio: 'Maison avec jardin à Villeurbanne, deux golden retrievers sociables à la maison.',
    experienceYears: 6,
    acceptedSpecies: ['dog'],
    acceptedSizes: ['dogSmall', 'dogMedium', 'dogLarge'],
    services: [
      { type: 'boarding', dailyRates: rates('lyon', 1.7, ['dogSmall', 'dogMedium', 'dogLarge']) },
      { type: 'dogWalking', walkPrice: 1400, walkDurationsMin: [30, 60], maxDogs: 4 },
    ],
    home: house(110, { residentAnimals: 'Deux golden retrievers de 4 et 6 ans', canSeparate: false }),
    pawPoints: 1180,
    completedMissions: 33,
    rating: 4.7,
    reviewCount: 28,
    identityVerified: true,
    joinedAt: '2024-11-23',
  },
  {
    id: 'sitter-nora',
    firstName: 'Nora',
    age: 29,
    cityId: 'geneve',
    offset: [0.9, -1.2],
    radiusKm: 10,
    bio: 'Assistante en soins animaliers CFC. J’accueille chats et petits chiens dans mon appartement des Eaux-Vives.',
    experienceYears: 7,
    acceptedSpecies: ['cat', 'dog'],
    acceptedSizes: ['cat', 'dogSmall', 'dogMedium'],
    services: [
      { type: 'boarding', dailyRates: rates('geneve', 1.4, ['cat', 'dogSmall', 'dogMedium']) },
      { type: 'homeVisits', dailyRates: rates('geneve', 1.25, ['cat', 'dogSmall', 'dogMedium']) },
    ],
    home: apartment(80),
    certifications: [{ name: 'CFC Gardienne d’animaux', country: 'CH', status: 'verified' }],
    pawPoints: 2050,
    completedMissions: 61,
    rating: 4.9,
    reviewCount: 49,
    identityVerified: true,
    joinedAt: '2024-04-08',
  },
  {
    id: 'sitter-luca',
    firstName: 'Luca',
    age: 24,
    cityId: 'geneve',
    offset: [-2.2, 2.8],
    radiusKm: 18,
    bio: 'Randonneur, je propose de longues balades au bord du lac et dans les bois de Jussy.',
    experienceYears: 2,
    acceptedSpecies: ['dog'],
    acceptedSizes: ['dogSmall', 'dogMedium', 'dogLarge', 'dogXL'],
    services: [
      { type: 'dogWalking', walkPrice: 3000, walkDurationsMin: [60, 120], maxDogs: 3 },
      { type: 'homeVisits', dailyRates: rates('geneve', 1.2, ['dogSmall', 'dogMedium', 'dogLarge', 'dogXL']) },
    ],
    pawPoints: 310,
    completedMissions: 9,
    rating: 4.5,
    reviewCount: 7,
    identityVerified: true,
    joinedAt: '2026-01-20',
  },
  {
    id: 'sitter-emma',
    firstName: 'Emma',
    age: 33,
    cityId: 'geneve',
    offset: [2.6, 3.5],
    radiusKm: 15,
    bio: 'Je viens de rejoindre 4PetsGo. Maison à Vandœuvres avec jardin clôturé, idéale pour les chiens qui aiment courir.',
    experienceYears: 2,
    acceptedSpecies: ['dog', 'cat'],
    acceptedSizes: ALL_SIZES,
    services: [{ type: 'boarding', dailyRates: rates('geneve', 1.15) }],
    home: house(140),
    pawPoints: 0,
    completedMissions: 1,
    reviewCount: 1,
    rating: 5,
    identityVerified: true,
    joinedAt: '2026-10-29',
  },
  {
    id: 'sitter-julien',
    firstName: 'Julien',
    age: 36,
    cityId: 'lausanne',
    offset: [0.6, 0.4],
    radiusKm: 12,
    bio: 'Infirmier de nuit, disponible en journée pour les visites et l’administration de traitements.',
    experienceYears: 5,
    acceptedSpecies: ['cat', 'dog'],
    acceptedSizes: ALL_SIZES,
    services: [{ type: 'homeVisits', dailyRates: rates('lausanne', 1.3) }],
    pawPoints: 990,
    completedMissions: 30,
    rating: 4.8,
    reviewCount: 22,
    identityVerified: true,
    joinedAt: '2025-02-02',
  },
  {
    id: 'sitter-chloe',
    firstName: 'Chloé',
    age: 52,
    cityId: 'marseille',
    offset: [1.5, 1],
    radiusKm: 15,
    bio: 'Villa avec terrasse ombragée, je garde un ou deux chiens de petite ou moyenne taille.',
    experienceYears: 3,
    acceptedSpecies: ['dog'],
    acceptedSizes: ['dogSmall', 'dogMedium'],
    services: [{ type: 'boarding', dailyRates: rates('marseille', 1.5, ['dogSmall', 'dogMedium']) }],
    home: house(95, { garden: 'partlyFenced' }),
    pawPoints: 450,
    completedMissions: 14,
    rating: 4.6,
    reviewCount: 11,
    identityVerified: true,
    joinedAt: '2025-07-07',
  },
];

export const DEMO_SITTERS: SitterProfile[] = seeds.map(({ offset, ...s }, i) => ({
  certifications: [],
  unavailableDates: [],
  ...s,
  avatarSeed: i,
  // Stable demo usernames: first name + age (e.g. "ines41").
  handle: ownerHandle(s.firstName, s.age),
  recentStays: demoStays(s.services, s.completedMissions, i),
  location: near(s.cityId, offset[0], offset[1]),
}));
