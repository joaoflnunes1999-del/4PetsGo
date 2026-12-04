import type { Country, GeoPoint } from '@/domain/types';
import { CITIES } from '@/features/sitters/cities';

/**
 * Postal codes → country and an approximate position, without any network call.
 * France: 5 digits, positioned at the department's prefecture (first 2 digits; 20 = Corsica, 980 = Monaco).
 * Switzerland (and Liechtenstein): 4 digits, positioned at the main town of the 2-digit postal area.
 * On iOS the full address is geocoded by Apple first; this table is the offline fallback (web, no network).
 */

const FR: Record<string, [number, number]> = {
  '01': [46.205, 5.226], '02': [49.564, 3.62], '03': [46.566, 3.333], '04': [44.093, 6.236], '05': [44.559, 6.079],
  '06': [43.71, 7.262], '07': [44.735, 4.599], '08': [49.773, 4.72], '09': [42.965, 1.607], '10': [48.297, 4.074],
  '11': [43.212, 2.353], '12': [44.35, 2.575], '13': [43.296, 5.37], '14': [49.183, -0.371], '15': [44.926, 2.44],
  '16': [45.648, 0.156], '17': [46.16, -1.151], '18': [47.081, 2.399], '19': [45.267, 1.772], '20': [41.919, 8.739],
  '21': [47.322, 5.041], '22': [48.514, -2.76], '23': [46.171, 1.871], '24': [45.184, 0.721], '25': [47.238, 6.024],
  '26': [44.933, 4.892], '27': [49.024, 1.151], '28': [48.444, 1.489], '29': [47.996, -4.102], '30': [43.837, 4.36],
  '31': [43.605, 1.444], '32': [43.646, 0.586], '33': [44.838, -0.579], '34': [43.611, 3.877], '35': [48.117, -1.678],
  '36': [46.81, 1.691], '37': [47.394, 0.685], '38': [45.188, 5.724], '39': [46.675, 5.555], '40': [43.89, -0.5],
  '41': [47.586, 1.335], '42': [45.44, 4.387], '43': [45.043, 3.885], '44': [47.218, -1.554], '45': [47.903, 1.909],
  '46': [44.448, 1.441], '47': [44.203, 0.616], '48': [44.518, 3.5], '49': [47.478, -0.563], '50': [49.116, -1.091],
  '51': [48.957, 4.363], '52': [48.111, 5.139], '53': [48.073, -0.77], '54': [48.692, 6.184], '55': [48.773, 5.161],
  '56': [47.658, -2.76], '57': [49.12, 6.176], '58': [46.99, 3.159], '59': [50.629, 3.057], '60': [49.43, 2.082],
  '61': [48.432, 0.091], '62': [50.291, 2.777], '63': [45.778, 3.087], '64': [43.295, -0.371], '65': [43.233, 0.078],
  '66': [42.699, 2.895], '67': [48.573, 7.752], '68': [48.079, 7.358], '69': [45.764, 4.836], '70': [47.622, 6.155],
  '71': [46.306, 4.828], '72': [48.006, 0.199], '73': [45.564, 5.917], '74': [45.899, 6.129], '75': [48.857, 2.352],
  '76': [49.443, 1.099], '77': [48.54, 2.66], '78': [48.801, 2.13], '79': [46.323, -0.464], '80': [49.894, 2.296],
  '81': [43.929, 2.148], '82': [44.018, 1.355], '83': [43.124, 5.928], '84': [43.949, 4.806], '85': [46.67, -1.426],
  '86': [46.58, 0.34], '87': [45.833, 1.262], '88': [48.174, 6.449], '89': [47.798, 3.567], '90': [47.638, 6.863],
  '91': [48.629, 2.441], '92': [48.892, 2.207], '93': [48.909, 2.439], '94': [48.79, 2.455], '95': [49.036, 2.076],
};
const MONACO: [number, number] = [43.738, 7.424];

const CH: Record<string, [number, number]> = {
  '10': [46.52, 6.633], '11': [46.48, 6.4], '12': [46.204, 6.143], '13': [46.7, 6.55], '14': [46.778, 6.641],
  '15': [46.68, 6.85], '16': [46.62, 7.0], '17': [46.806, 7.161], '18': [46.46, 6.85], '19': [46.233, 7.36],
  '20': [46.99, 6.931], '21': [46.9, 6.6], '22': [46.95, 6.85], '23': [47.1, 6.83], '24': [47.06, 6.75],
  '25': [47.137, 7.247], '26': [47.15, 7.0], '27': [47.25, 7.25], '28': [47.365, 7.343], '29': [47.415, 7.075],
  '30': [46.948, 7.447], '31': [46.92, 7.5], '32': [47.07, 7.3], '33': [47.05, 7.62], '34': [46.94, 7.78],
  '35': [46.8, 7.55], '36': [46.758, 7.628], '37': [46.65, 7.65], '38': [46.686, 7.863], '39': [46.316, 7.988],
  '40': [47.559, 7.588], '41': [47.5, 7.7], '42': [47.42, 7.5], '43': [47.55, 7.8], '44': [47.484, 7.734],
  '45': [47.208, 7.537], '46': [47.35, 7.903], '47': [47.3, 7.75], '48': [47.288, 7.946], '49': [47.215, 7.791],
  '50': [47.392, 8.044], '51': [47.45, 8.2], '52': [47.48, 8.21], '53': [47.58, 8.29], '54': [47.473, 8.307],
  '55': [47.35, 8.28], '56': [47.3, 8.35], '57': [47.4, 8.1], '58': [47.4, 8.2], '59': [47.4, 8.2],
  '60': [47.05, 8.309], '61': [47.05, 8.0], '62': [47.17, 8.11], '63': [47.166, 8.515], '64': [47.02, 8.653],
  '65': [46.192, 9.017], '66': [46.17, 8.795], '67': [46.4, 8.9], '68': [46.004, 8.951], '69': [45.98, 8.95],
  '70': [46.85, 9.532], '71': [46.77, 9.2], '72': [46.95, 9.7], '73': [46.95, 9.6], '74': [46.7, 9.44],
  '75': [46.497, 9.838], '76': [46.35, 9.75], '77': [46.32, 10.06], '78': [46.6, 9.6], '79': [46.6, 9.6],
  '80': [47.377, 8.54], '81': [47.52, 8.54], '82': [47.697, 8.635], '83': [47.35, 8.75], '84': [47.5, 8.724],
  '85': [47.557, 8.898], '86': [47.25, 8.7], '87': [47.2, 9.0], '88': [47.26, 8.6], '89': [47.4, 8.4],
  '90': [47.424, 9.376], '91': [47.386, 9.279], '92': [47.46, 9.05], '93': [47.48, 9.49], '94': [47.38, 9.55],
  '95': [47.46, 9.04], '96': [47.3, 9.1], '97': [47.3, 9.1],
};
/** Liechtenstein (9485–9498): Vaduz, Swiss franc. */
const VADUZ: [number, number] = [47.141, 9.521];

export type PostalResult = { ok: true; code: string; country: Country; approx: GeoPoint } | { ok: false; error: string };

/**
 * The other served countries (Europe, 04/12/2026): the code's format, checked on the code without spaces, and how it
 * is written. Its town and position come from OpenStreetMap (lookupPostalTown); offline, the country's main city.
 */
type Format = { re: RegExp; write?: (m: RegExpExecArray) => string; example: string };
const d = (n: number): Format => ({ re: new RegExp(`^(\\d{${n}})$`), example: '1234567'.slice(0, n) });
const split = (re: RegExp, sep: string, example: string): Format => ({ re, write: (m) => `${m[1]}${sep}${m[2]}`, example });
const prefixed = (prefix: string, n: number, example: string): Format => ({
  re: new RegExp(`^(?:${prefix}-?)?(\\d{${n}})$`),
  write: (m) => `${prefix}-${m[1]}`,
  example,
});
export const POSTAL_FORMATS: Record<Exclude<Country, 'FR' | 'CH'>, Format> = {
  DE: d(5), AT: d(4), BE: d(4), ES: d(5), IT: d(5), CY: d(4), HU: d(4), RO: d(6), BG: d(4), HR: d(5), SI: d(4),
  EE: d(5), DK: d(4), FI: d(5), NO: d(4),
  LU: { re: /^(?:L-?)?(\d{4})$/, write: (m) => `L-${m[1]}`, example: 'L-1009' },
  NL: split(/^(\d{4})([A-Z]{2})$/, ' ', '1012 AB'),
  IE: split(/^([A-Z]\d[\dW])([A-Z0-9]{4})$/, ' ', 'D02 X285'),
  PT: { re: /^(\d{4})-?(\d{3})?$/, write: (m) => (m[2] ? `${m[1]}-${m[2]}` : m[1]), example: '1000-001' },
  GR: split(/^(\d{3})(\d{2})$/, ' ', '105 57'),
  MT: split(/^([A-Z]{3})(\d{4})$/, ' ', 'VLT 1117'),
  PL: split(/^(\d{2})-?(\d{3})$/, '-', '00-950'),
  CZ: split(/^(\d{3})(\d{2})$/, ' ', '110 00'),
  SK: split(/^(\d{3})(\d{2})$/, ' ', '811 01'),
  SE: split(/^(\d{3})(\d{2})$/, ' ', '111 22'),
  LV: prefixed('LV', 4, 'LV-1050'),
  LT: prefixed('LT', 5, 'LT-01100'),
  GB: split(/^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/, ' ', 'SW1A 1AA'),
};

/** An example of the country's postal code, for the field's placeholder. */
export function postalExample(country: Country): string {
  if (country === 'FR') return '75011';
  if (country === 'CH') return '1204';
  return POSTAL_FORMATS[country].example;
}

/** Whether the country's codes contain letters (the field then gets the full keyboard). */
export const postalHasLetters = (country: Country): boolean => /[A-Z]/.test(postalExample(country));

/**
 * A postal code → its country and an approximate position. Without a country: France (5 digits) or Switzerland and
 * Liechtenstein (4 digits), as before Europe; with the country chosen by the member, that country's format.
 */
export function parsePostalCode(input: string, country?: Country): PostalResult {
  const code = input.replace(/\s/g, '');
  const pt = ([lat, lng]: [number, number]) => ({ lat, lng });
  if (country && country !== 'FR' && country !== 'CH') {
    const f = POSTAL_FORMATS[country];
    const m = f.re.exec(code.toUpperCase().replace(/[‐–]/g, '-'));
    if (!m) return { ok: false, error: `Code postal invalide. Exemple : ${f.example}` };
    const capital = CITIES.find((c) => c.country === country)!;
    return { ok: true, code: f.write ? f.write(m) : m[1], country, approx: { lat: capital.lat, lng: capital.lng } };
  }
  if (country !== 'CH' && /^\d{5}$/.test(code)) {
    if (code.startsWith('97')) return { ok: false, error: 'Les départements d’outre-mer ne sont pas encore desservis.' };
    if (code.startsWith('980')) return { ok: true, code, country: 'FR', approx: pt(MONACO) };
    const dep = FR[code.slice(0, 2)];
    return dep ? { ok: true, code, country: 'FR', approx: pt(dep) } : { ok: false, error: 'Code postal introuvable.' };
  }
  if (country !== 'FR' && /^\d{4}$/.test(code)) {
    const n = Number(code);
    if (n >= 9485 && n <= 9498) return { ok: true, code, country: 'CH', approx: pt(VADUZ) };
    const area = CH[code.slice(0, 2)];
    return area ? { ok: true, code, country: 'CH', approx: pt(area) } : { ok: false, error: 'Code postal introuvable.' };
  }
  if (country === 'FR') return { ok: false, error: 'Code postal invalide. Exemple : 75011' };
  if (country === 'CH') return { ok: false, error: 'Code postal invalide. Exemple : 1204' };
  return { ok: false, error: 'Code postal à 5 chiffres (France) ou à 4 chiffres (Suisse).' };
}
