/**
 * Statut du Pet Sitter (founder's decisions of 29/12/2026): particulier or professionnel. A professional gives the
 * number of their business, checked in an official register by the server (`verify-business`): SIRET in France
 * (INSEE, recherche-entreprises.api.gouv.fr), IDE in Switzerland and Liechtenstein (UID register), and in the other
 * countries of the European Union the VAT number (VIES, European Commission). Outside the EU, France and Switzerland
 * (United Kingdom, Norway, Monaco), and without a VAT number, there is no professional status: « Professionnel
 * seulement avec TVA » (founder's decision of 29/12/2026). The badge « Professionnel vérifié » comes only from that
 * check. Here: the format and check digit, to help while typing.
 */
export type SitterStatus = 'individual' | 'professional';
/** ISO country of the business register: 'FR', 'CH' or an EU country with a VAT number. */
export type BusinessCountry = string;
export type BusinessKind = 'siret' | 'ide' | 'vat';

/** VIES: format of the VAT number after the country prefix (European Commission's published patterns). */
const VAT_FORMATS: Record<string, RegExp> = {
  AT: /^U\d{8}$/,
  BE: /^[01]\d{9}$/,
  BG: /^\d{9,10}$/,
  CY: /^\d{8}[A-Z]$/,
  CZ: /^\d{8,10}$/,
  DE: /^\d{9}$/,
  DK: /^\d{8}$/,
  EE: /^\d{9}$/,
  ES: /^[0-9A-Z]\d{7}[0-9A-Z]$/,
  FI: /^\d{8}$/,
  GR: /^\d{9}$/,
  HR: /^\d{11}$/,
  HU: /^\d{8}$/,
  IE: /^(\d{7}[A-W][A-I]?|\d[A-Z+*]\d{5}[A-W])$/,
  IT: /^\d{11}$/,
  LT: /^(\d{9}|\d{12})$/,
  LU: /^\d{8}$/,
  LV: /^\d{11}$/,
  MT: /^\d{8}$/,
  NL: /^\d{9}B\d{2}$/,
  PL: /^\d{10}$/,
  PT: /^\d{9}$/,
  RO: /^\d{2,10}$/,
  SE: /^\d{12}$/,
  SI: /^\d{8}$/,
  SK: /^\d{10}$/,
};

/** Countries whose businesses are checked through VIES (the EU without France, which has the SIRET). */
export const VAT_COUNTRIES = Object.keys(VAT_FORMATS);

/** How a business of this country is checked, or null: no professional status there. */
export function businessKind(country: BusinessCountry): BusinessKind | null {
  if (country === 'FR') return 'siret';
  if (country === 'CH' || country === 'LI') return 'ide';
  return VAT_FORMATS[country] ? 'vat' : null;
}

/** VIES writes Greece « EL ». */
export const vatPrefix = (country: BusinessCountry) => (country === 'GR' ? 'EL' : country);

/** « PT 516 123 456 », « pt516123456 » or « 516123456 » → « 516123456 ». */
export function vatBody(country: BusinessCountry, raw: string): string {
  const s = raw.toUpperCase().replace(/[^0-9A-Z+*]/g, '');
  const prefix = vatPrefix(country);
  return (s.startsWith(prefix) ? s.slice(prefix.length) : s).slice(0, 12);
}

export const isValidVat = (country: BusinessCountry, raw: string) => !!VAT_FORMATS[country]?.test(vatBody(country, raw));

const digits = (s: string) => s.replace(/\D/g, '');

/** 14 digits; Luhn check, except La Poste's establishments (SIREN 356000000: sum of the digits a multiple of 5). */
export function isValidSiret(raw: string): boolean {
  const d = digits(raw);
  if (d.length !== 14) return false;
  if (d.startsWith('356000000')) return [...d].reduce((s, c) => s + Number(c), 0) % 5 === 0;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    let n = Number(d[13 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

/** « CHE-123.456.789 », « CHE123456789 » or 9 digits → the 9 digits; check digit modulo 11 (weights 5 4 3 2 7 6 5 4). */
export function ideDigits(raw: string): string {
  return digits(raw.replace(/^\s*CHE/i, ''));
}

export function isValidIde(raw: string): boolean {
  const d = ideDigits(raw);
  if (d.length !== 9) return false;
  const w = [5, 4, 3, 2, 7, 6, 5, 4];
  const sum = w.reduce((s, x, i) => s + x * Number(d[i]), 0);
  const check = 11 - (sum % 11);
  if (check === 10) return false;
  return (check === 11 ? 0 : check) === Number(d[8]);
}

/** The number as stored and sent to the server: 14 digits (FR), 9 digits (CH), the VAT number without its prefix. */
export function businessNumber(country: BusinessCountry, raw: string): string {
  const kind = businessKind(country);
  return kind === 'siret' ? digits(raw).slice(0, 14) : kind === 'ide' ? ideDigits(raw).slice(0, 9) : vatBody(country, raw);
}

export function isValidBusinessNumber(country: BusinessCountry, raw: string): boolean {
  const kind = businessKind(country);
  return kind === 'siret' ? isValidSiret(raw) : kind === 'ide' ? isValidIde(raw) : kind === 'vat' ? isValidVat(country, raw) : false;
}

/** Long enough to be judged (the error shows only then). */
export function businessNumberComplete(country: BusinessCountry, raw: string): boolean {
  const kind = businessKind(country);
  const n = businessNumber(country, raw);
  return kind === 'siret' ? n.length === 14 : kind === 'ide' ? n.length === 9 : n.length >= 8;
}

/** « 123 456 789 00012 » / « CHE-123.456.789 » / « PT 516123456 ». */
export function formatBusinessNumber(country: BusinessCountry, raw: string): string {
  const d = businessNumber(country, raw);
  const kind = businessKind(country);
  if (kind === 'siret') return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9), d.slice(9, 14)].filter(Boolean).join(' ');
  if (kind === 'ide') return d.length ? `CHE-${[d.slice(0, 3), d.slice(3, 6), d.slice(6, 9)].filter(Boolean).join('.')}` : '';
  return d.length ? `${vatPrefix(country)} ${d}` : '';
}

/** The register of the Pet Sitter's country (Liechtenstein uses the Swiss register); France without a country. */
export const businessCountryFor = (country: string | undefined): BusinessCountry =>
  !country ? 'FR' : country === 'LI' ? 'CH' : country;

/** The countries offered for a business: France, Switzerland, then the EU countries with a VAT number. */
export const BUSINESS_COUNTRIES: BusinessCountry[] = ['FR', 'CH', ...VAT_COUNTRIES];
