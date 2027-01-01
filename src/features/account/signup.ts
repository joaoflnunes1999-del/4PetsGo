/**
 * Sign-up rules for personal details (Pet Sitter profile, founder's request of 01/12/2026). Pure and tested;
 * the server applies the same rules (supabase/migrations/20261201101203_signup_details.sql).
 */

// ---------------------------------------------------------------------------
// Birth date: typed as digits only, slashes appear by themselves ("15031990" → "15/03/1990").
// ---------------------------------------------------------------------------

export function formatBirthInput(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/** "15/03/1990" → "1990-03-15" when the date exists and is in the past. */
export function parseBirthDate(text: string, now = new Date()): string | undefined {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text.trim());
  if (!m) return undefined;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso || date.getTime() > now.getTime()) return undefined;
  return iso;
}

export function ageOn(isoBirth: string, now = new Date()): number {
  const [y, m, d] = isoBirth.split('-').map(Number);
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age;
}

export const MIN_SITTER_AGE = 18;

/** Error for the birth date field, or undefined when it is fine (or still being typed). */
export function birthDateError(text: string, now = new Date()): string | undefined {
  if (text.replace(/\D/g, '').length < 8) return undefined;
  const iso = parseBirthDate(text, now);
  if (!iso) return 'Date invalide';
  const age = ageOn(iso, now);
  if (age < MIN_SITTER_AGE) return 'Vous devez avoir au moins 18 ans';
  if (age > 110) return 'Date invalide';
  return undefined;
}

// ---------------------------------------------------------------------------
// Phone: international dialling code + national number, stored in E.164 ("+33612345678").
// ---------------------------------------------------------------------------

export type DialCode = { iso: string; dial: string; country: string; lengths: readonly number[] };

/** Countries served first (France, Switzerland, Liechtenstein), then the other served European countries and Monaco. */
export const DIAL_CODES: readonly DialCode[] = [
  { iso: 'FR', dial: '+33', country: 'France', lengths: [9] },
  { iso: 'CH', dial: '+41', country: 'Suisse', lengths: [9] },
  { iso: 'LI', dial: '+423', country: 'Liechtenstein', lengths: [7] },
  { iso: 'BE', dial: '+32', country: 'Belgique', lengths: [8, 9] },
  { iso: 'LU', dial: '+352', country: 'Luxembourg', lengths: [6, 7, 8, 9] },
  { iso: 'MC', dial: '+377', country: 'Monaco', lengths: [8, 9] },
  { iso: 'DE', dial: '+49', country: 'Allemagne', lengths: [10, 11] },
  { iso: 'IT', dial: '+39', country: 'Italie', lengths: [9, 10] },
  { iso: 'ES', dial: '+34', country: 'Espagne', lengths: [9] },
  { iso: 'PT', dial: '+351', country: 'Portugal', lengths: [9] },
  { iso: 'GB', dial: '+44', country: 'Royaume-Uni', lengths: [10] },
  { iso: 'NL', dial: '+31', country: 'Pays-Bas', lengths: [9] },
  { iso: 'AT', dial: '+43', country: 'Autriche', lengths: [8, 9, 10, 11, 12, 13] },
  { iso: 'IE', dial: '+353', country: 'Irlande', lengths: [7, 8, 9] },
  { iso: 'DK', dial: '+45', country: 'Danemark', lengths: [8] },
  { iso: 'SE', dial: '+46', country: 'Suède', lengths: [7, 8, 9] },
  { iso: 'NO', dial: '+47', country: 'Norvège', lengths: [8] },
  { iso: 'FI', dial: '+358', country: 'Finlande', lengths: [6, 7, 8, 9, 10] },
  { iso: 'PL', dial: '+48', country: 'Pologne', lengths: [9] },
  { iso: 'CZ', dial: '+420', country: 'Tchéquie', lengths: [9] },
  { iso: 'SK', dial: '+421', country: 'Slovaquie', lengths: [9] },
  { iso: 'HU', dial: '+36', country: 'Hongrie', lengths: [8, 9] },
  { iso: 'RO', dial: '+40', country: 'Roumanie', lengths: [9] },
  { iso: 'BG', dial: '+359', country: 'Bulgarie', lengths: [8, 9] },
  { iso: 'GR', dial: '+30', country: 'Grèce', lengths: [10] },
  { iso: 'HR', dial: '+385', country: 'Croatie', lengths: [8, 9] },
  { iso: 'SI', dial: '+386', country: 'Slovénie', lengths: [8] },
  { iso: 'EE', dial: '+372', country: 'Estonie', lengths: [7, 8] },
  { iso: 'LV', dial: '+371', country: 'Lettonie', lengths: [8] },
  { iso: 'LT', dial: '+370', country: 'Lituanie', lengths: [8] },
  { iso: 'CY', dial: '+357', country: 'Chypre', lengths: [8] },
  { iso: 'MT', dial: '+356', country: 'Malte', lengths: [8] },
];

export const dialFor = (iso: string): DialCode => DIAL_CODES.find((c) => c.iso === iso) ?? DIAL_CODES[0];

const LANGUAGE_DIAL: Record<string, string> = { fr: 'FR', pt: 'PT', es: 'ES', de: 'DE', it: 'IT', nl: 'NL', en: 'GB' };

/**
 * The dialling code offered first (founder's request of 17/12/2026): the country of the address picked in the form,
 * else where the visitor is (country of the connection, Cloudflare), else the language of the app (Portuguese →
 * +351, French → +33…). A country we have no code for is skipped.
 */
export function defaultDialIso(o: { addressCountry?: string | null; geoCountry?: string | null; language: string }): string {
  const known = (iso?: string | null) => (iso && DIAL_CODES.some((c) => c.iso === iso) ? iso : undefined);
  return known(o.addressCountry) ?? known(o.geoCountry) ?? LANGUAGE_DIAL[o.language] ?? 'FR';
}

/** A mobile number of the country, as a hint in the phone field (without the trunk 0). */
const EXAMPLES: Record<string, string> = {
  FR: '6 12 34 56 78', CH: '78 123 45 67', LI: '660 12 34', BE: '470 12 34 56', LU: '628 123 456', MC: '6 12 34 56 78',
  DE: '151 23456789', IT: '312 345 6789', ES: '612 34 56 78', PT: '912 345 678', GB: '7400 123456', NL: '6 12345678',
  AT: '664 1234567',
};

export function phoneExample(code: DialCode): string {
  if (EXAMPLES[code.iso]) return EXAMPLES[code.iso];
  const digits = '123456789012'.slice(0, code.lengths[0]);
  return digits.replace(/(\d{2})(?=\d)/g, '$1 ');
}

/** National number as typed ("06 12 34 56 78") → E.164, or undefined when its length does not fit the country. */
export function toE164(code: DialCode, typed: string): string | undefined {
  let digits = typed.replace(/\D/g, '');
  // The national trunk "0" is dropped, except in Italy where it is part of the number.
  if (code.iso !== 'IT' && digits.startsWith('0')) digits = digits.slice(1);
  return code.lengths.includes(digits.length) ? `${code.dial}${digits}` : undefined;
}

/** A number in E.164 ("+33612345678"). */
export const isE164 = (v: string): boolean => /^\+[1-9]\d{6,14}$/.test(v);

/**
 * A stored number back into the field (care sheet, founder's request of 01/01/2027): the longest dialling code it
 * starts with and the rest; a number typed before the dialling code existed stays as typed, with the default code.
 */
export function splitPhone(stored: string, fallbackIso: string): { iso: string; national: string } {
  const v = stored.replace(/[^\d+]/g, '');
  const code = v.startsWith('+') ? [...DIAL_CODES].sort((a, b) => b.dial.length - a.dial.length).find((c) => v.startsWith(c.dial)) : undefined;
  return code ? { iso: code.iso, national: v.slice(code.dial.length) } : { iso: fallbackIso, national: stored.trim() };
}

/** What a phone field stores: E.164 when the number fits its country, otherwise the code and what was typed (refused by the form). */
export function phoneValue(code: DialCode, typed: string): string {
  if (!typed.trim()) return '';
  return toE164(code, typed) ?? `${code.dial} ${typed.trim()}`;
}

// ---------------------------------------------------------------------------
// Password: at least 8 characters, a letter and a digit; the confirmation must match.
// ---------------------------------------------------------------------------

export function passwordError(pw: string): string | undefined {
  if (!pw) return undefined;
  if (pw.length < 8 || !/\p{L}/u.test(pw) || !/\d/.test(pw)) return 'Au moins 8 caractères, dont une lettre et un chiffre';
  return undefined;
}

// ---------------------------------------------------------------------------
// Username: suggested from the first name, editable at sign-up if the name is free (whatever the case).
// ---------------------------------------------------------------------------

export const HANDLE_RE = /^[A-Za-z][A-Za-z0-9]{2,23}$/;

export type HandleStatus = 'empty' | 'invalid' | 'taken' | 'free';

export function handleStatus(input: string, taken: Iterable<string>): HandleStatus {
  const h = input.trim().replace(/^@/, '');
  if (!h) return 'empty';
  if (!HANDLE_RE.test(h)) return 'invalid';
  const used = new Set([...taken].map((x) => x.replace(/^@/, '').toLowerCase()));
  return used.has(h.toLowerCase()) ? 'taken' : 'free';
}

/** Small seeded generator, so the suggested username stays the same while the first name is typed. */
export function seededRandom(seed: number): () => number {
  let a = Math.floor(seed * 2 ** 31) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
