/**
 * Input sanitization (founder's request, 03/12/2026). Mirrors `private.clean_text` on the server, which stays
 * the guarantee: the app cleans while typing (invisible characters) and before sending (everything else).
 */

/** C0/C1 controls (except the line break), DEL, zero-width and bidirectional override characters, BOM. */
const INVISIBLE = /[\u0001-\u0008\u000B-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;
const ODD_SPACES = /[\u0009\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g;
/** Markup tags (<b>, </script>, <img …>); "<3" and "2 < 5" are kept. */
const TAGS = /<\/?[A-Za-z][^<>]*>/g;

/** While typing: only removes what can never be wanted (invisible and control characters). Keeps spaces. */
export function stripInvisible(input: string): string {
  return input.replace(/\r\n?/g, '\n').replace(INVISIBLE, '');
}

/** Before sending: full cleaning, identical to the server's rules. */
export function cleanText(input: string | null | undefined, opts: { multiline?: boolean; maxLength?: number } = {}): string {
  if (input == null) return '';
  let v = input.normalize('NFC').replace(/\r\n?/g, '\n').replace(ODD_SPACES, ' ').replace(INVISIBLE, '').replace(TAGS, '');
  if (opts.multiline) {
    v = v.replace(/ +\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/ {2,}/g, ' ');
  } else {
    v = v.replace(/\s+/g, ' ');
  }
  v = v.replace(/^[ \n]+|[ \n]+$/g, '');
  return opts.maxLength ? Array.from(v).slice(0, opts.maxLength).join('') : v;
}

/** Every string (and key) of a JSON value, cleaned like a multi-line text. */
export function cleanJson<T>(value: T): T {
  if (typeof value === 'string') return cleanText(value, { multiline: true }) as T;
  if (Array.isArray(value)) return value.map((v) => cleanJson(v)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [cleanText(k), cleanJson(v)])) as T;
  }
  return value;
}

/** E-mail as sent to the server: cleaned, lower case, no spaces at all. */
export function cleanEmail(input: string): string {
  return cleanText(input).replace(/\s/g, '').toLowerCase();
}

/** Only the digits (codes, postal codes, phone numbers before formatting). */
export function digitsOnly(input: string, maxLength?: number): string {
  const d = input.replace(/\D/g, '');
  return maxLength ? d.slice(0, maxLength) : d;
}

/** Default maximum lengths of the fields, aligned with the database's check constraints. */
export const FIELD_MAX = { line: 120, multiline: 2000 } as const;
