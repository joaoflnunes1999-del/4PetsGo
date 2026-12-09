// The language of an e-mail 4PetsGo sends: the member's app language if we have it, else their country's, else French.
export type EmailLang = 'fr' | 'pt' | 'en' | 'es' | 'de' | 'it' | 'nl';
export const EMAIL_LANGS: EmailLang[] = ['fr', 'pt', 'en', 'es', 'de', 'it', 'nl'];

/** The language of a country, for a member who never sent theirs (older app versions). */
const COUNTRY_LANG: Record<string, EmailLang> = { PT: 'pt', ES: 'es', DE: 'de', AT: 'de', IT: 'it', NL: 'nl', GB: 'en', IE: 'en', MT: 'en' };

export const emailLang = (lang: string | null | undefined, country?: string | null): EmailLang =>
  EMAIL_LANGS.includes(lang as EmailLang) ? (lang as EmailLang) : (COUNTRY_LANG[country ?? ''] ?? 'fr');
