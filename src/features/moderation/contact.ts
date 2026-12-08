/**
 * Contact details in a comment (founder's request of 08/12/2026): every comment on a story is checked before it is
 * sent, and refused when it holds an e-mail address or a phone number, so members cannot leave 4PetsGo to book. The
 * server applies the same rules (`private.has_contact`, `CONTACT_NOT_ALLOWED`): this copy only answers at once.
 *  - an e-mail, also written « julie arobase orange point fr », « julie (at) free [dot] fr », or a mail provider's name;
 *  - a phone number: 9 digits or more, spaces, dots, dashes and brackets between them ignored (dates, hours and
 *    prices have fewer).
 */
const TLD = '(?:com|fr|ch|net|org|pt|be|de|it|es|nl|eu|io|me|info|co|uk|lu|li|at|br)';
const AT_DOMAIN = new RegExp(`@\\s*[a-z0-9-]+\\s*\\.\\s*${TLD}(?![a-z0-9_])`);
const SPELLED = new RegExp(
  `[a-z0-9._%+-]+\\s*(?:@|\\(at\\)|\\[at\\]|\\bat\\b|\\barobase\\b|\\barroba\\b)\\s*[a-z0-9-]+\\s*(?:\\.|\\(dot\\)|\\[dot\\]|\\bdot\\b|\\bpoint\\b|\\bponto\\b|\\bpunto\\b|\\bpunkt\\b)\\s*${TLD}(?![a-z0-9_])`,
);
const PROVIDER = /\b(?:gmail|hotmail|outlook|yahoo|icloud|protonmail|proton\.me|gmx|wanadoo|laposte|bluewin|sapo)\b/;
const PHONE = /\+?[0-9][0-9\s.()-]{7,}[0-9]/g;

export function hasContact(text: string): boolean {
  const t = (text ?? '').toLowerCase();
  if (AT_DOMAIN.test(t) || SPELLED.test(t) || PROVIDER.test(t)) return true;
  return (t.match(PHONE) ?? []).some((m) => m.replace(/\D/g, '').length >= 9);
}

export const CONTACT_MESSAGE = 'Pour votre sécurité, les e-mails et numéros de téléphone ne sont pas autorisés dans les commentaires.';
