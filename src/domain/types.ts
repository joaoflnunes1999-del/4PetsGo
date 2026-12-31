import type { ExtraKey, ExtraPrices, RequestExtra } from '@/features/extras/extras';
/** Core domain model. Mirrors the future Supabase schema (phase 2). */

/** Served countries (registry with currencies and minimum prices: `features/locale/countries.ts`). */
export type Country =
  | 'FR'
  | 'CH'
  | 'LU'
  | 'IE'
  | 'DE'
  | 'NL'
  | 'BE'
  | 'ES'
  | 'SI'
  | 'LT'
  | 'PL'
  | 'CY'
  | 'PT'
  | 'HR'
  | 'GR'
  | 'MT'
  | 'CZ'
  | 'SK'
  | 'EE'
  | 'HU'
  | 'RO'
  | 'LV'
  | 'BG'
  | 'DK'
  | 'SE'
  | 'AT'
  | 'FI'
  | 'IT';
export type Currency = 'EUR' | 'CHF';
export type Species = 'dog' | 'cat' | 'rodent' | 'bird' | 'fish' | 'reptile';
export type Sex = 'male' | 'female';
export type Role = 'owner' | 'sitter';

/** Size category used by the minimum-price grid. */
export type SizeCategory = 'cat' | 'dogSmall' | 'dogMedium' | 'dogLarge' | 'dogXL';

export type ServiceType = 'boarding' | 'homeVisits' | 'dogWalking';

export type LevelId = 'beginner' | 'explorer' | 'advanced' | 'expert' | 'master';

export type GeoPoint = { lat: number; lng: number };

export type City = { id: string; name: string; region: string; country: Country } & GeoPoint;

export type MedUnit = 'mg' | 'ml' | 'ui' | 'tablet' | 'drop';
export type MedRoute = 'oral' | 'injection' | 'skin' | 'other';

/** One medication of the care sheet, explicit (09/12/2026): checked again by the server. */
export type Medication = {
  id: string;
  name: string;
  quantity: number;
  unit: MedUnit;
  route: MedRoute;
  /** When: « Matin et soir, après le repas ». */
  schedule: string;
};

/** A vet prescription of the care sheet (photo or PDF): `uri` on this device until sent, `path` in `care-files`. */
export type CareFile = { id: string; name: string; mime: string; size: number; uri?: string; path?: string };

export type PetProfile = {
  id: string; // Pet ID
  ownerId: string;
  name: string;
  species: Species;
  breedId: string;
  birthDate?: string; // ISO yyyy-mm-dd
  estimatedAgeYears?: number;
  sex?: Sex;
  weightKg?: number;
  bio?: string;
  /** Photo id from the gallery; undefined = breed library image. */
  mainPhotoId?: string;
  personality: {
    traits: string[];
    energy?: 'low' | 'medium' | 'high';
    withAnimals?: string;
    withChildren?: string;
    socialization?: string;
    fears?: string;
    commands?: string;
    notes?: string;
  };
  routine: {
    feeding?: string;
    activities?: string;
    walks?: string;
    sleep?: string;
    toys?: string;
    other?: string;
  };
  care: {
    vetName?: string;
    vetPhone?: string;
    vetAddress?: string;
    microchip?: string;
    /** Emergency part of the signed sheet (B7, 31/12/2026): someone to call, and urgent care allowed up to this amount (0 = always reach the Owner first). */
    emergencyName?: string;
    emergencyPhone?: string;
    emergencyCareLimitCents?: number;
    /** Health (founder's request, 02/12/2026): what the Pet Sitter must know to care for the pet. */
    allergies?: string;
    healthConditions?: string;
    specialCare?: string;
    medications: Medication[];
    /** Vet prescriptions, part of the signed sheet. */
    files?: CareFile[];
    /** When the Owner signed this exact sheet (the server's; any change of the sheet undoes it). */
    signedAt?: string;
  };
  createdAt: string;
};

export type PetPhoto = {
  id: string;
  petId: string;
  uri: string;
  width?: number;
  height?: number;
  caption?: string;
  createdAt: string;
  /** Storage key once the photo is on the server (its `uri` is then a signed URL, refreshed at each start). */
  remotePath?: string;
  /** 'profile' (kept, 6 per pet; the default for older photos) or 'story' (24 h in the feed, then erased). */
  kind?: 'profile' | 'story';
  /** A story's end (24 h after it was published). */
  expiresAt?: string;
  /** The light thumbnail's storage key and signed URL, when the photo has one. */
  thumbPath?: string;
  thumbUri?: string;
};

export type HomeDetails = {
  housing: 'apartment' | 'house';
  surfaceM2: number;
  balcony: boolean;
  garden: 'none' | 'fenced' | 'partlyFenced' | 'open';
  children: boolean;
  residentAnimals?: string;
  canSeparate: boolean;
  sleepingSpot?: string;
};

export type SitterService = {
  type: ServiceType;
  /** Boarding & home visits: daily rate per size category (cents), always ≥ minimum. */
  dailyRates?: Partial<Record<SizeCategory, number>>;
  /** Dog walking: price per walk (cents), freely negotiated. */
  walkPrice?: number;
  walkDurationsMin?: number[];
  maxDogs?: number;
};

/** What a coming day already holds for a Pet Sitter (server: sitter_day_loads). */
export type DayLoad = { boarding: boolean; visits: number; walks: number };

/** Agenda Pro settings (founder's decision of 03/12/2026), applied by the server while the sitter is Pro. */
export type AgendaRules = {
  maxVisitsPerDay: number;
  maxWalksPerDay: number;
  /** ISO weekdays off, 1 = Monday … 7 = Sunday. */
  weeklyOffDays: number[];
  /** Free days required between two stays. */
  boardingGapDays: number;
  /** A new request must start at least this many days from today. */
  minNoticeDays: number;
};

export type SitterProfile = {
  id: string;
  firstName: string;
  /** Username without "@", e.g. "ines41": searchable from the home screen. */
  handle: string;
  /** Most recent completed stays (newest first), for the average price shown on the map. */
  recentStays?: StayRecord[];
  /** Age in years (shown on the public profile). */
  age: number;
  photoUri?: string;
  avatarSeed: number; // used for the generated avatar when no photo
  cityId: string;
  /** Town of the Pet Sitter's address (« Viry »), shown instead of the nearest listed city when known. */
  town?: string;
  location: GeoPoint;
  radiusKm: number;
  bio: string;
  experienceYears: number;
  acceptedSpecies: Species[];
  acceptedSizes: SizeCategory[];
  services: SitterService[];
  home?: HomeDetails;
  certifications: { name: string; country: Country; status: 'pending' | 'verified' | 'expired' }[];
  pawPoints: number;
  completedMissions: number;
  rating?: number; // 0–5
  reviewCount: number;
  /** Particulier (default) or professionnel (29/12/2026); the badge only with `businessVerifiedAt`. */
  sitterStatus?: 'individual' | 'professional';
  /** The business number given by this Pet Sitter (own profile only, never sent in the profile row). */
  business?: { country: string; number: string };
  /** Set by the server once the register confirmed the business: the badge « Entreprise vérifiée ». */
  businessVerifiedAt?: string;
  /** Set by the server: until when both professional documents are validated and valid (B2, « Professionnel vérifié »). */
  documentsVerifiedUntil?: string;
  /** Own profile: the last answer of the register for `business` (`checked` = that number). */
  businessCheck?: { number: string; verified: boolean; failure: 'NOT_FOUND' | 'INACTIVE' | 'NAME_MISMATCH' | 'BUSINESS_TAKEN' | null; name?: string };
  /** Own profile: the tax number recorded by the server (DAC7, 29/12/2026); only its country and last 3 characters. */
  taxInfo?: { country: string; ending: string };
  /** ISO dates the sitter is NOT available (holidays, set in their agenda). */
  unavailableDates: string[];
  /** ISO dates already taken by a locked or confirmed mission (from the server, or this device's requests). */
  bookedDates?: string[];
  /** Per coming day: a stay, visits, walks (server and this device's locked requests). */
  dayLoads?: Record<string, DayLoad>;
  /** Agenda Pro settings (stored even when Pro ends; applied only while Pro). */
  agendaRules?: AgendaRules;
  /** 4PetsGo Pro until this time (ISO), written by the server only. */
  proUntil?: string;
  /** « Ma vitrine » (Pro): paid extras this Pet Sitter offers (shown and requested only while Pro). */
  extras?: ExtraKey[];
  /** Version of the Charte du Pet Sitter 4PetsGo this Pet Sitter accepted (dated by the server). */
  charterVersion?: number;
  /** Trial nights this Pet Sitter offered (0 €): the badge « Nuit d'essai offerte ». */
  freeTrials?: number;
  joinedAt: string;
};

/** Where the owner searches from: device position (GPS) or the address they typed. Never shown publicly. */
/** `town`: the town of the address (« Viry »), shown on the profile instead of the nearest listed city. */
export type OwnerLocation = GeoPoint & { source: 'gps' | 'address'; label: string; town?: string };

/** A finished stay, used for the sitter's average price per animal type (map card). */
export type StayRecord = { service: ServiceType; size: SizeCategory; unitPriceCents: number; endedAt: string };

/**
 * Private personal details given at sign-up (mirrors public.personal_details: only the member reads them).
 * The password is never part of it: it goes to Supabase Auth and is never stored on the device.
 */
/** Asked at sign-up (founder's request of 17/12/2026): Madame, Monsieur, or rather not say. Private. */
export type Civility = 'mrs' | 'mr';

/** Private details: an Owner gives only the last name and civility (birth date and phone stay empty). */
export type PersonalDetails = { lastName: string; email: string; birthDate: string; phone: string; civility?: Civility };

export type OwnerProfile = {
  id: string;
  firstName: string;
  /** Personal handle without "@", e.g. "julie77" (see features/owners/handle.ts). */
  handle: string;
  cityId: string;
  /** Owner Club member until this time (ISO), written by the server only (Stripe webhook). */
  clubUntil?: string;
  location?: OwnerLocation;
  /** Circular profile photo (edited from the profile's pencil). */
  photoUri?: string;
};

export type OfferParty = 'owner' | 'sitter';

export type OfferStatus = 'pending' | 'countered' | 'accepted' | 'declined' | 'expired' | 'superseded';

export type Offer = {
  id: string;
  by: OfferParty;
  priceCents: number;
  message?: string;
  createdAt: string;
  expiresAt: string;
  status: OfferStatus;
  /** Price of each extra of the thread (per unit, or for the stay); priceCents is the total, extras included. */
  extraPrices?: ExtraPrices;
  /** « Nuit d'essai »: its price in this offer (0 = offered by the Pet Sitter); absent = no trial night. */
  trialCents?: number;
};

export type ThreadStatus = 'negotiating' | 'agreed' | 'declined' | 'expired' | 'closed';

export type NegotiationThread = {
  sitterId: string;
  status: ThreadStatus;
  offers: Offer[];
  /** Extras of the request this Pet Sitter received (those they offer, while Pro). */
  extras?: RequestExtra[];
  /** Visits and walks: travel fee fixed by the server for this Pet Sitter (round trip × days), added to the agreed price. */
  kmFeeCents?: number;
};

export type RequestStatus = 'open' | 'locked' | 'expired' | 'cancelled';

export type BookingRequest = {
  /** Unique mission identifier, e.g. 4PG-7K2Q9X. */
  id: string;
  ownerId: string;
  petIds: string[];
  service: ServiceType;
  startDate: string; // ISO date
  days: number;
  country: Country;
  currency: Currency;
  note?: string;
  createdAt: string;
  status: RequestStatus;
  lockedSitterId?: string;
  lockedOfferId?: string;
  lockedAt?: string;
  threads: NegotiationThread[];
  /** Extras the Owner asked for (each thread keeps those its Pet Sitter offers). */
  extras?: RequestExtra[];
  /** « Nuit d'essai » asked for (boarding): the night, 2 to 14 days before the stay. */
  trialDate?: string;
  /** Requests on the server (phase 2, block 2): minimum price set by the server, and what the other party needs
   * to see (the Pet Sitter does not have the Owner's pets on their device). */
  remote?: boolean;
  floorCents?: number;
  ownerName?: string;
  /** The Owner is an Owner Club member: their request comes first in the Pet Sitter's list, with the crown. */
  ownerClub?: boolean;
  petSummaries?: { id: string; name: string; species: Species; breedId: string; weightKg?: number }[];
  /** When the mission of this request ended (code de fin): the days after it are free again (founder's request,
   * 09/12/2026: a stay ended early, or settled before it began, never keeps its days in the agenda). */
  missionEndedAt?: string;
  /** A cancelled mission (server): who cancelled it and when (drives the priority alert of the other party). */
  cancelledBy?: 'owner' | 'sitter';
  cancelledAt?: string;
  /** The mission was cancelled or ended because this party closed their account (and when). */
  closedByAccount?: 'owner' | 'sitter';
  closedAt?: string;
};
