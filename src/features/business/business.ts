/**
 * Statut du Pet Sitter (founder's decision of 29/12/2026): particulier or professionnel. A professional gives the
 * number of their business, checked in the official register by the server (`verify-business`): SIRET in France
 * (INSEE, recherche-entreprises.api.gouv.fr), IDE in Switzerland (UID register). The badge « Professionnel vérifié »
 * comes only from that check. Here: the format and check digit, to help while typing.
 */
export type SitterStatus = 'individual' | 'professional';
export type BusinessCountry = 'FR' | 'CH';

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

/** The number as stored and sent to the server: 14 digits (FR) or 9 digits (CH). */
export const businessNumber = (country: BusinessCountry, raw: string) => (country === 'FR' ? digits(raw) : ideDigits(raw));

export const isValidBusinessNumber = (country: BusinessCountry, raw: string) => (country === 'FR' ? isValidSiret(raw) : isValidIde(raw));

/** « 123 456 789 00012 » / « CHE-123.456.789 ». */
export function formatBusinessNumber(country: BusinessCountry, raw: string): string {
  const d = businessNumber(country, raw);
  if (country === 'FR') return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9), d.slice(9, 14)].filter(Boolean).join(' ');
  return d.length ? `CHE-${[d.slice(0, 3), d.slice(3, 6), d.slice(6, 9)].filter(Boolean).join('.')}` : '';
}

/** France or Switzerland, from the country of the Pet Sitter's address (Liechtenstein uses the Swiss register). */
export const businessCountryFor = (country: string | undefined): BusinessCountry => (country === 'CH' || country === 'LI' ? 'CH' : 'FR');
