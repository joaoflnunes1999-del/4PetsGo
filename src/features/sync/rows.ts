/**
 * Pure mapping between the app's objects and the Supabase rows (tables of supabase/migrations).
 * The IO lives in src/lib/remote.ts and the reconciliation in src/store/accountSync.ts.
 */
import { EXTRA_KEYS, isExtraKey } from '@/features/extras/extras';
import type { Civility, Country, HomeDetails, OwnerProfile, PersonalDetails, PetPhoto, PetProfile, Role, SitterProfile, SitterService } from '@/domain/types';
import { getCity } from '@/features/sitters/cities';

export type ProfileRow = {
  id: string;
  role: Role;
  first_name: string;
  city_id: string;
  country: Country;
  handle?: string | null;
  avatar_path?: string | null;
  club_until?: string | null;
  /** The app language the member uses (server e-mails are written in it). */
  language?: string | null;
  /** Day, night or like the phone (night mode, 18/12/2026); null = never chosen, the device keeps its own. */
  theme?: string | null;
  created_at?: string;
};

export type SitterRow = {
  id: string;
  age: number;
  bio: string;
  experience_years: number;
  radius_km: number;
  lat: number;
  lng: number;
  accepted_species: string[];
  accepted_sizes: string[];
  home: HomeDetails | null;
  unavailable_dates: string[];
  town?: string | null;
  pro_until?: string | null;
  extras?: string[];
  free_trials?: number;
  max_visits_per_day?: number;
  max_walks_per_day?: number;
  weekly_off_days?: number[];
  boarding_gap_days?: number;
  min_notice_days?: number;
  paw_points?: number;
  completed_missions?: number;
  rating?: number | string | null;
  review_count?: number;
  charter_version?: number | null;
  sitter_status?: 'individual' | 'professional';
  business_verified_at?: string | null;
  documents_verified_until?: string | null;
  created_at?: string;
};

export type ServiceRow = {
  sitter_id: string;
  type: SitterService['type'];
  daily_rates: Record<string, number> | null;
  walk_price_cents: number | null;
  walk_durations_min: number[] | null;
  max_dogs: number | null;
};

export type PetRow = {
  id: string;
  owner_id: string;
  name: string;
  species: PetProfile['species'];
  breed_id: string;
  birth_date: string | null;
  estimated_age_years: number | null;
  sex: PetProfile['sex'] | null;
  weight_kg: number | null;
  bio: string | null;
  main_photo_id: string | null;
  personality: PetProfile['personality'];
  routine: PetProfile['routine'];
  created_at?: string;
};

export type PetCareRow = {
  pet_id: string;
  vet_name: string | null;
  vet_phone: string | null;
  vet_address: string | null;
  microchip: string | null;
  medications: PetProfile['care']['medications'];
  allergies?: string | null;
  health_conditions?: string | null;
  special_care?: string | null;
  emergency_name?: string | null;
  emergency_phone?: string | null;
  emergency_care_limit_cents?: number | null;
  /** Read only: the server signs (`sign_pet_care`) and undoes the signature on any change. */
  signed_at?: string | null;
};

/** A vet prescription of the care sheet (`pet_care_files`). */
export type CareFileRow = { id: string; pet_id: string; storage_path: string; file_name: string; mime: string; size_bytes: number };

export type PhotoRow = {
  id: string;
  pet_id: string;
  owner_id: string;
  storage_path: string;
  width: number | null;
  height: number | null;
  caption: string | null;
  created_at?: string;
  /** Sent only for a story or a photo with a thumbnail (an older photo's row keeps the same fingerprint). */
  kind?: 'profile' | 'story';
  thumb_path?: string | null;
  expires_at?: string | null;
};

export type PersonalRow = { id: string; last_name: string; birth_date: string | null; phone: string | null; civility: Civility | null };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isUuid = (id: string) => UUID_RE.test(id);

/** Stable JSON (sorted keys): two equal rows give the same string, so unchanged rows are never sent again. */
export function stableHash(value: unknown): string {
  const norm = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(norm)
      : v && typeof v === 'object'
        ? Object.fromEntries(
            Object.keys(v as object)
              .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
              .sort()
              .map((k) => [k, norm((v as Record<string, unknown>)[k])]),
          )
        : v;
  return JSON.stringify(norm(value));
}

const RADII = [5, 10, 15, 20, 30];
/** The database accepts 5, 10, 15, 20 or 30 km: the closest one. */
export const toRadius = (km: number) => RADII.reduce((best, r) => (Math.abs(r - km) < Math.abs(best - km) ? r : best), RADII[0]);

/** Public sitter position is rounded to about 1 km (the address is never shown). */
const round2 = (n: number) => Math.round(n * 100) / 100;

const nul = <T,>(v: T | undefined): T | null => (v === undefined || v === '' ? null : v);

export function profileRow(uid: string, role: Role, p: { firstName: string; handle: string; cityId: string }, language?: string, theme?: string): ProfileRow {
  const row: ProfileRow = { id: uid, role, first_name: p.firstName, city_id: p.cityId, country: getCity(p.cityId).country, handle: p.handle };
  return { ...row, ...(language ? { language } : {}), ...(theme ? { theme } : {}) };
}

export function sitterRow(uid: string, s: SitterProfile): SitterRow {
  return {
    id: uid,
    age: s.age,
    bio: s.bio,
    experience_years: s.experienceYears,
    radius_km: toRadius(s.radiusKm),
    lat: round2(s.location.lat),
    lng: round2(s.location.lng),
    accepted_species: s.acceptedSpecies,
    accepted_sizes: s.acceptedSizes,
    home: s.home ?? null,
    unavailable_dates: s.unavailableDates,
    town: s.town ?? null,
    // The charter version accepted (the server dates it and refuses any other than the current one).
    ...(s.charterVersion ? { charter_version: s.charterVersion } : {}),
    // Particulier or professionnel (the badge is the server's, never sent).
    sitter_status: s.sitterStatus ?? 'individual',
    // « Ma vitrine » extras (shown and requested only while Pro).
    ...(s.extras ? { extras: EXTRA_KEYS.filter((k) => s.extras!.includes(k)) } : {}),
    // Agenda Pro settings (applied by the server only while Pro).
    ...(s.agendaRules
      ? {
          max_visits_per_day: s.agendaRules.maxVisitsPerDay,
          max_walks_per_day: s.agendaRules.maxWalksPerDay,
          weekly_off_days: [...s.agendaRules.weeklyOffDays].sort(),
          boarding_gap_days: s.agendaRules.boardingGapDays,
          min_notice_days: s.agendaRules.minNoticeDays,
        }
      : {}),
  };
}

export function serviceRows(uid: string, services: SitterService[]): ServiceRow[] {
  return services.map((x) => ({
    sitter_id: uid,
    type: x.type,
    daily_rates: (x.dailyRates as Record<string, number> | undefined) ?? null,
    walk_price_cents: nul(x.walkPrice),
    walk_durations_min: nul(x.walkDurationsMin),
    max_dogs: nul(x.maxDogs),
  }));
}

export function personalRow(uid: string, p: PersonalDetails): PersonalRow {
  return { id: uid, last_name: p.lastName, birth_date: p.birthDate || null, phone: p.phone || null, civility: p.civility ?? null };
}

/** `mainPhotoRemoteId` only once that photo exists on the server (foreign key). */
export function petRow(uid: string, remoteId: string, pet: PetProfile, mainPhotoRemoteId?: string): PetRow {
  return {
    id: remoteId,
    owner_id: uid,
    name: pet.name,
    species: pet.species,
    breed_id: pet.breedId,
    birth_date: nul(pet.birthDate),
    estimated_age_years: nul(pet.estimatedAgeYears),
    sex: nul(pet.sex),
    weight_kg: nul(pet.weightKg),
    bio: nul(pet.bio),
    main_photo_id: mainPhotoRemoteId ?? null,
    personality: pet.personality,
    routine: pet.routine,
  };
}

export function petCareRow(remoteId: string, pet: PetProfile): PetCareRow {
  const c = pet.care ?? { medications: [] };
  return {
    pet_id: remoteId,
    vet_name: nul(c.vetName),
    vet_phone: nul(c.vetPhone),
    vet_address: nul(c.vetAddress),
    microchip: nul(c.microchip),
    medications: c.medications ?? [],
    allergies: nul(c.allergies),
    health_conditions: nul(c.healthConditions),
    special_care: nul(c.specialCare),
    emergency_name: nul(c.emergencyName),
    emergency_phone: nul(c.emergencyPhone),
    emergency_care_limit_cents: c.emergencyCareLimitCents ?? null,
  };
}

/** Storage key in the `pet-photos` bucket: {owner_id}/{pet_id}/{photo_id}.jpg (the bucket's policy checks the folder). */
export const photoPath = (uid: string, petRemoteId: string, photoRemoteId: string) => `${uid}/${petRemoteId}/${photoRemoteId}.jpg`;
export const avatarPath = (uid: string) => `${uid}/avatar.jpg`;

export function photoRow(uid: string, remoteId: string, petRemoteId: string, ph: PetPhoto): PhotoRow {
  return {
    id: remoteId,
    pet_id: petRemoteId,
    owner_id: uid,
    storage_path: photoPath(uid, petRemoteId, remoteId),
    width: nul(ph.width),
    height: nul(ph.height),
    caption: nul(ph.caption),
    ...(ph.kind === 'story' ? { kind: 'story' as const } : null),
    ...(ph.thumbPath ? { thumb_path: ph.thumbPath } : null),
  };
}

const und = <T,>(v: T | null | undefined): T | undefined => (v === null ? undefined : v);

export function petFromRows(row: PetRow, care?: PetCareRow | null, files: CareFileRow[] = []): PetProfile {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    species: row.species,
    breedId: row.breed_id,
    birthDate: und(row.birth_date),
    estimatedAgeYears: row.estimated_age_years === null ? undefined : Number(row.estimated_age_years),
    sex: und(row.sex),
    weightKg: row.weight_kg === null ? undefined : Number(row.weight_kg),
    bio: und(row.bio),
    mainPhotoId: und(row.main_photo_id),
    personality: row.personality ?? { traits: [] },
    routine: row.routine ?? {},
    care: {
      vetName: und(care?.vet_name),
      vetPhone: und(care?.vet_phone),
      vetAddress: und(care?.vet_address),
      microchip: und(care?.microchip),
      allergies: und(care?.allergies),
      healthConditions: und(care?.health_conditions),
      specialCare: und(care?.special_care),
      emergencyName: und(care?.emergency_name),
      emergencyPhone: und(care?.emergency_phone),
      emergencyCareLimitCents: care?.emergency_care_limit_cents ?? undefined,
      medications: care?.medications ?? [],
      files: files.map((f) => ({ id: f.id, name: f.file_name, mime: f.mime, size: f.size_bytes, path: f.storage_path })),
      signedAt: und(care?.signed_at),
    },
    createdAt: row.created_at ?? new Date().toISOString(),
  };
}

export function photoFromRow(row: PhotoRow, uri: string): PetPhoto & { remotePath: string } {
  return {
    id: row.id,
    petId: row.pet_id,
    uri,
    width: und(row.width),
    height: und(row.height),
    caption: und(row.caption),
    createdAt: row.created_at ?? new Date().toISOString(),
    remotePath: row.storage_path,
    ...(row.kind === 'story' ? { kind: 'story' as const, expiresAt: und(row.expires_at) } : null),
    ...(row.thumb_path ? { thumbPath: row.thumb_path } : null),
  };
}

/**
 * The search position saved with the account (founder's request, 09/12/2026: an address given once is never asked
 * again): the zone kept on the server (`member_areas`, rounded to 0.01°), named after the member's address.
 */
export function savedOwnerLocation(
  area: { lat: number; lng: number } | null | undefined,
  address: { street: string; postal_code: string; town: string } | null | undefined,
): OwnerProfile['location'] {
  if (!area || !Number.isFinite(Number(area.lat)) || !Number.isFinite(Number(area.lng))) return undefined;
  return {
    lat: Number(area.lat),
    lng: Number(area.lng),
    source: 'address',
    label: address ? `${address.street}, ${address.postal_code} ${address.town}` : 'Ma zone',
    town: address?.town,
  };
}

export function ownerFromRow(row: ProfileRow, keep?: Pick<OwnerProfile, 'location'>, photoUri?: string, saved?: OwnerProfile['location']): OwnerProfile {
  return {
    id: row.id,
    firstName: row.first_name,
    handle: row.handle ?? '',
    cityId: row.city_id,
    clubUntil: und(row.club_until),
    location: keep?.location ?? saved,
    photoUri,
  };
}

/** A sitter seen in search (or the member's own sitter profile) from its three tables. */
export function sitterFromRows(profile: ProfileRow, s: SitterRow, services: ServiceRow[], photoUri?: string): SitterProfile {
  return {
    id: profile.id,
    firstName: profile.first_name,
    handle: profile.handle ?? '',
    age: s.age,
    photoUri,
    avatarSeed: parseInt(profile.id.replace(/[^0-9a-f]/gi, '').slice(0, 6), 16) % 1000,
    cityId: profile.city_id,
    town: und(s.town),
    location: { lat: Number(s.lat), lng: Number(s.lng) },
    radiusKm: s.radius_km,
    bio: s.bio,
    experienceYears: s.experience_years,
    acceptedSpecies: s.accepted_species as SitterProfile['acceptedSpecies'],
    acceptedSizes: s.accepted_sizes as SitterProfile['acceptedSizes'],
    services: services
      .filter((x) => x.sitter_id === profile.id)
      .map((x) => ({
        type: x.type,
        dailyRates: und(x.daily_rates) as SitterService['dailyRates'],
        walkPrice: und(x.walk_price_cents),
        walkDurationsMin: und(x.walk_durations_min),
        maxDogs: und(x.max_dogs),
      })),
    home: und(s.home),
    certifications: [],
    pawPoints: s.paw_points ?? 0,
    completedMissions: s.completed_missions ?? 0,
    rating: s.rating === null || s.rating === undefined ? undefined : Number(s.rating),
    reviewCount: s.review_count ?? 0,
    unavailableDates: s.unavailable_dates ?? [],
    proUntil: und(s.pro_until),
    extras: (s.extras ?? []).filter(isExtraKey),
    ...(s.free_trials ? { freeTrials: s.free_trials } : {}),
    ...(s.charter_version ? { charterVersion: s.charter_version } : {}),
    ...(s.sitter_status === 'professional' ? { sitterStatus: 'professional' as const } : {}),
    ...(s.business_verified_at ? { businessVerifiedAt: s.business_verified_at } : {}),
    ...(s.documents_verified_until ? { documentsVerifiedUntil: s.documents_verified_until } : {}),
    agendaRules:
      s.max_visits_per_day === undefined
        ? undefined
        : {
            maxVisitsPerDay: s.max_visits_per_day,
            maxWalksPerDay: s.max_walks_per_day ?? 1,
            weeklyOffDays: s.weekly_off_days ?? [],
            boardingGapDays: s.boarding_gap_days ?? 0,
            minNoticeDays: s.min_notice_days ?? 0,
          },
    joinedAt: s.created_at ?? profile.created_at ?? new Date().toISOString(),
  };
}
