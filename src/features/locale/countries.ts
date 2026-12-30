import type { Country, Currency, SizeCategory } from '@/domain/types';

/**
 * Countries served by 4PetsGo (founder's decisions of 04/12/2026: the European Union, plus Switzerland,
 * Liechtenstein (served as Switzerland, in francs), Norway and the United Kingdom; Iceland blocked on 04/12/2026:
 * Stripe does not serve it).
 *  - Currency: the euro everywhere, except Switzerland and Liechtenstein (CHF).
 *  - Minimum daily price per pet (boarding and home visits): France's prices × the country's minimum wage ÷
 *    France's (rule of three, Eurostat gross monthly minimum wages of 1 January 2026, France = 1 823 €), rounded to
 *    10 cents. Switzerland keeps the prices the founder validated. The countries marked `reference` have no national
 *    minimum wage in euros (founder's approval of 30/12/2026): 64.86 % of the full-time median monthly earnings
 *    (Eurostat SES 2022, earn_ses22_mdeci), the average ratio of the 2026 minimum wage to that median in France,
 *    Germany, the Netherlands, Belgium, Ireland and Luxembourg; Norway and Sweden corrected from the 2022 exchange
 *    rate to November 2026's. The United Kingdom's is its legal minimum wage (GBP 12.71 an hour, April 2026) compared
 *    hour for hour with the SMIC.
 *  - Subscriptions (Pro, Owner Club) and the walk's price per km do not change with the country.
 * The same values live in `public.pricing_config` on the server (migration `…_europe_countries.sql`).
 */
export type CountryInfo = {
  /** Country name in French (the interface's source language). */
  name: string;
  currency: Currency;
  /** Gross monthly minimum wage in euros used for the rule of three (none for Switzerland). */
  minWageEur?: number;
  /** No national minimum wage in euros: reference wage from the median earnings (or, for the UK, the hourly wage). */
  reference?: boolean;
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
  DK: { name: 'Danemark', currency: 'EUR', minWageEur: 3242, reference: true, minDaily: prices(1510, 1600, 1960, 2310, 3020) },
  GB: { name: 'Royaume-Uni', currency: 'EUR', minWageEur: 2308, reference: true, minDaily: prices(1080, 1140, 1390, 1650, 2150) },
  NO: { name: 'Norvège', currency: 'EUR', minWageEur: 3096, reference: true, minDaily: prices(1440, 1530, 1870, 2210, 2890) },
  SE: { name: 'Suède', currency: 'EUR', minWageEur: 2150, reference: true, minDaily: prices(1000, 1060, 1300, 1530, 2000) },
  AT: { name: 'Autriche', currency: 'EUR', minWageEur: 2018, reference: true, minDaily: prices(940, 1000, 1220, 1440, 1880) },
  FI: { name: 'Finlande', currency: 'EUR', minWageEur: 2201, reference: true, minDaily: prices(1030, 1090, 1330, 1570, 2050) },
  IT: { name: 'Italie', currency: 'EUR', minWageEur: 1465, reference: true, minDaily: prices(680, 720, 880, 1040, 1370) },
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
