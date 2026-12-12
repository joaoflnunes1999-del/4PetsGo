import type { Country, Currency, SizeCategory } from '@/domain/types';
import { distanceKm } from '@/features/sitters/geo';

/**
 * Countries served by 4PetsGo (founder's decisions of 04/12/2026: the European Union, plus Switzerland,
 * Liechtenstein (served as Switzerland, in francs), Norway and the United Kingdom; Iceland blocked on 04/12/2026:
 * Stripe does not serve it).
 *  - Currency: the euro everywhere, except Switzerland and Liechtenstein (CHF).
 *  - Minimum daily price per pet (boarding and home visits): France's prices × the country's minimum wage ÷
 *    France's (rule of three, Eurostat gross monthly minimum wages of 1 January 2026, France = 1 823 €), rounded to
 *    10 cents. Switzerland keeps the prices the founder validated. ⚠️ À valider : the countries marked `estimate`
 *    have no national minimum wage (or not in euros) and use a reference wage estimated by Claude.
 *  - Subscriptions (Pro, Owner Club) and the walk's price per km do not change with the country.
 * The same values live in `public.pricing_config` on the server (migration `…_europe_countries.sql`).
 */
export type CountryInfo = {
  /** Country name in French (the interface's source language). */
  name: string;
  currency: Currency;
  /** Gross monthly minimum wage in euros used for the rule of three (none for Switzerland). */
  minWageEur?: number;
  /** ⚠️ À valider : no national minimum wage in euros, reference wage estimated. */
  estimate?: boolean;
  minDaily: Record<SizeCategory, number>;
};

const prices = (cat: number, dogSmall: number, dogMedium: number, dogLarge: number, dogXL: number): Record<SizeCategory, number> => ({
  cat,
  dogSmall,
  dogMedium,
  dogLarge,
  dogXL,
});

export const COUNTRIES: Record<Country, CountryInfo> = {
  FR: { name: 'France', currency: 'EUR', minWageEur: 1823, minDaily: prices(850, 900, 1100, 1300, 1700) },
  CH: { name: 'Suisse', currency: 'CHF', minDaily: prices(2020, 2140, 2610, 3080, 4030) },
  LU: { name: 'Luxembourg', currency: 'EUR', minWageEur: 2704, minDaily: prices(1260, 1330, 1630, 1930, 2520) },
  IE: { name: 'Irlande', currency: 'EUR', minWageEur: 2391, minDaily: prices(1110, 1180, 1440, 1710, 2230) },
  DE: { name: 'Allemagne', currency: 'EUR', minWageEur: 2343, minDaily: prices(1090, 1160, 1410, 1670, 2180) },
  NL: { name: 'Pays-Bas', currency: 'EUR', minWageEur: 2295, minDaily: prices(1070, 1130, 1380, 1640, 2140) },
  BE: { name: 'Belgique', currency: 'EUR', minWageEur: 2112, minDaily: prices(980, 1040, 1270, 1510, 1970) },
  ES: { name: 'Espagne', currency: 'EUR', minWageEur: 1381, minDaily: prices(640, 680, 830, 980, 1290) },
  SI: { name: 'Slovénie', currency: 'EUR', minWageEur: 1278, minDaily: prices(600, 630, 770, 910, 1190) },
  LT: { name: 'Lituanie', currency: 'EUR', minWageEur: 1153, minDaily: prices(540, 570, 700, 820, 1080) },
  PL: { name: 'Pologne', currency: 'EUR', minWageEur: 1139, minDaily: prices(530, 560, 690, 810, 1060) },
  CY: { name: 'Chypre', currency: 'EUR', minWageEur: 1088, minDaily: prices(510, 540, 660, 780, 1010) },
  PT: { name: 'Portugal', currency: 'EUR', minWageEur: 1073, minDaily: prices(500, 530, 650, 770, 1000) },
  HR: { name: 'Croatie', currency: 'EUR', minWageEur: 1050, minDaily: prices(490, 520, 630, 750, 980) },
  GR: { name: 'Grèce', currency: 'EUR', minWageEur: 1027, minDaily: prices(480, 510, 620, 730, 960) },
  MT: { name: 'Malte', currency: 'EUR', minWageEur: 994, minDaily: prices(460, 490, 600, 710, 930) },
  CZ: { name: 'Tchéquie', currency: 'EUR', minWageEur: 924, minDaily: prices(430, 460, 560, 660, 860) },
  SK: { name: 'Slovaquie', currency: 'EUR', minWageEur: 915, minDaily: prices(430, 450, 550, 650, 850) },
  EE: { name: 'Estonie', currency: 'EUR', minWageEur: 886, minDaily: prices(410, 440, 530, 630, 830) },
  HU: { name: 'Hongrie', currency: 'EUR', minWageEur: 838, minDaily: prices(390, 410, 510, 600, 780) },
  RO: { name: 'Roumanie', currency: 'EUR', minWageEur: 795, minDaily: prices(370, 390, 480, 570, 740) },
  LV: { name: 'Lettonie', currency: 'EUR', minWageEur: 780, minDaily: prices(360, 390, 470, 560, 730) },
  BG: { name: 'Bulgarie', currency: 'EUR', minWageEur: 620, minDaily: prices(290, 310, 370, 440, 580) },
  DK: { name: 'Danemark', currency: 'EUR', minWageEur: 2680, estimate: true, minDaily: prices(1250, 1320, 1620, 1910, 2500) },
  GB: { name: 'Royaume-Uni', currency: 'EUR', minWageEur: 2550, estimate: true, minDaily: prices(1190, 1260, 1540, 1820, 2380) },
  NO: { name: 'Norvège', currency: 'EUR', minWageEur: 2150, estimate: true, minDaily: prices(1000, 1060, 1300, 1530, 2000) },
  SE: { name: 'Suède', currency: 'EUR', minWageEur: 2100, estimate: true, minDaily: prices(980, 1040, 1270, 1500, 1960) },
  AT: { name: 'Autriche', currency: 'EUR', minWageEur: 2000, estimate: true, minDaily: prices(930, 990, 1210, 1430, 1870) },
  FI: { name: 'Finlande', currency: 'EUR', minWageEur: 1900, estimate: true, minDaily: prices(890, 940, 1150, 1350, 1770) },
  IT: { name: 'Italie', currency: 'EUR', minWageEur: 1560, estimate: true, minDaily: prices(730, 770, 940, 1110, 1450) },
};

/** Every served country, France first, then by name. */
export const COUNTRY_CODES = (Object.keys(COUNTRIES) as Country[]).sort((a, b) =>
  a === 'FR' ? -1 : b === 'FR' ? 1 : COUNTRIES[a].name.localeCompare(COUNTRIES[b].name, 'fr'),
);

/** ISO 3166 code (any case) → served country: Liechtenstein is served as Switzerland, Monaco as France. */
export function servedCountry(code: string | null | undefined): Country | undefined {
  const c = (code ?? '').trim().toUpperCase();
  if (c === 'LI') return 'CH';
  if (c === 'MC') return 'FR';
  if (c === 'UK') return 'GB';
  return c in COUNTRIES ? (c as Country) : undefined;
}

export const countryName = (c: Country): string => COUNTRIES[c].name;

/**
 * Where 4PetsGo opens first (founder's decisions of 05/12/2026): the trade mark is filed in France, and the launch
 * covers all of France and, since 12/12/2026, all of Portugal, plus the Swiss side of the Geneva area: in Switzerland, only within LAUNCH_ZONE (50 km around
 * Viry, 74580, where the founder lives; correction of the same day: France is open everywhere). The other countries stay configured above (prices, Stripe, addresses): reopening one is adding it
 * here and `update public.pricing_config set open = true where country = …` on the server
 * (migrations `…_open_countries.sql`, `…_launch_zone.sql`), which refuses any other country or place.
 */
export const LAUNCH_COUNTRIES: readonly Country[] = ['FR', 'PT', 'CH'];

/** 50 km around Viry (74580, Haute-Savoie): Geneva, Annecy, Annemasse, Thonon, Nyon, Gland… */
export const LAUNCH_ZONE = { center: { lat: 46.123037, lng: 6.033171 }, radiusKm: 50, countries: ['CH'] as readonly Country[] } as const;

/**
 * Connected to the real project, the launch countries only; without a project (local demo, E2E) every configured
 * country stays open, so that the demo and the tests keep their Swiss and European members.
 */
export const openCountries = (connected: boolean): readonly Country[] => (connected ? LAUNCH_COUNTRIES : COUNTRY_CODES);

const CONNECTED = !!process.env.EXPO_PUBLIC_SUPABASE_URL;

export const OPEN_COUNTRIES = openCountries(CONNECTED);

/** Inside the launch zone (always true without a project: demo, E2E). */
export function inLaunchZone(p: { lat: number; lng: number }, connected: boolean = CONNECTED): boolean {
  if (!connected) return true;
  return distanceKm(p, LAUNCH_ZONE.center) <= LAUNCH_ZONE.radiusKm;
}

export const isOpenCountry = (c: Country | undefined): c is Country => !!c && OPEN_COUNTRIES.includes(c);

/** The open countries, France first, then by name. */
export const OPEN_COUNTRY_CODES: Country[] = COUNTRY_CODES.filter(isOpenCountry);

/** Countries open only inside the launch zone (Switzerland); the other open countries are open everywhere. */
export const zoneOnly = (c: Country): boolean => LAUNCH_ZONE.countries.includes(c);

/** A place where a member can join: an open country and, in Switzerland with the real project, inside the launch zone. */
export function isOpenPlace(country: Country | undefined, p: { lat: number; lng: number }, connected: boolean = CONNECTED): boolean {
  if (!country || !openCountries(connected).includes(country)) return false;
  return !zoneOnly(country) || inLaunchZone(p, connected);
}

/** What the app says outside the launch zone (French key, translated on display). */
export const CLOSED_PLACE_MESSAGE = 'Pour l’instant, 4PetsGo est disponible partout en France et au Portugal et, en Suisse, dans la région de Genève (à moins de 50 km de Viry).';
