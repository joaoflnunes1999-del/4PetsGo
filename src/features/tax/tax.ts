/**
 * Informations fiscales (DAC7; founder's decisions of 29/12/2026, approved mock-up): a Pet Sitter living in the
 * European Union gives their tax identification number before their first payout; 4PetsGo reports what it paid them
 * each year. The server checks the number with the European Commission's TIN on Europa service (format and check
 * digit; nobody can say whose number it is). A verified professional's business number serves as tax number. Outside
 * the EU (Switzerland, Liechtenstein, Norway, United Kingdom, Monaco): nothing asked (⚠️ à valider).
 */
export const EU_COUNTRIES = [
  'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU',
  'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK',
];

export const taxNeeded = (country: string | undefined) => !!country && EU_COUNTRIES.includes(country);

/** The number's own name in its country (names of numbers stay in their language), and an example. */
const NAMES: Record<string, { name: string; example: string }> = {
  FR: { name: 'Numéro fiscal', example: '12 34 567 890 123' },
  PT: { name: 'NIF', example: '123 456 789' },
  ES: { name: 'NIF / NIE', example: '12345678Z' },
  DE: { name: 'Steuer-ID', example: '12 345 678 901' },
  IT: { name: 'Codice fiscale', example: 'RSSMRA85T10A562S' },
  BE: { name: 'Numéro national', example: '85.07.30-033.28' },
  NL: { name: 'BSN', example: '123456789' },
  LU: { name: 'Matricule national', example: '1985 0730 12345' },
  AT: { name: 'Steuernummer', example: '12 345 6789' },
  IE: { name: 'PPS Number', example: '1234567T' },
};

export function tinName(country: string): string {
  return NAMES[country]?.name ?? 'Numéro d’identification fiscale';
}

export function tinExample(country: string): string | undefined {
  return NAMES[country]?.example;
}

/** As stored and sent: letters and digits only, upper case. */
export const normalizeTin = (raw: string) => raw.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 20);

/** Worth sending to the check: at least 5 characters. */
export const tinComplete = (raw: string) => normalizeTin(raw).length >= 5;

/** « se terminant par ••• 123 »: the last 3 characters, all the app keeps. */
export const tinEnding = (raw: string) => normalizeTin(raw).slice(-3);
