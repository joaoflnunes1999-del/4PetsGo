import { getLocales } from 'expo-localization';

import { useAppStore } from '@/store/useAppStore';

import { DE } from './de';
import { EN } from './en';
import { ES } from './es';
import { IT } from './it';
import { NL } from './nl';
import { PT } from './pt';
import { languageFromCode, languageFromQuery, translate, type Language } from './translate';

export type { Language } from './translate';

/** Languages of the app (founder's requests of 01/12, 02/12 and 04/12/2026: Italian), each named in its own language. */
export const LANGUAGES: { id: Language; label: string }[] = [
  { id: 'fr', label: 'Français' },
  { id: 'en', label: 'English' },
  { id: 'de', label: 'Deutsch' },
  { id: 'es', label: 'Español' },
  { id: 'it', label: 'Italiano' },
  { id: 'nl', label: 'Nederlands' },
  { id: 'pt', label: 'Português' },
];

const DICTIONARIES: Record<Language, Record<string, string> | undefined> = { fr: undefined, pt: PT, en: EN, es: ES, de: DE, nl: NL, it: IT };

/** Until the member picks one in the settings: the device's language when the app has it, French otherwise. */
export function deviceLanguage(): Language {
  // Web app: the language of the visitor's place and browser, suggested by the Cloudflare Worker (geo_lang cookie,
  // src/features/locale/geoLanguage.ts): Ticino → Italian, Vaud → French, Portugal → Portuguese…
  const geo = geoCookie();
  if (geo) return geo;
  try {
    return languageFromCode(getLocales()[0]?.languageCode);
  } catch {
    return 'fr';
  }
}

function geoCookie(): Language | undefined {
  if (typeof document === 'undefined') return undefined;
  const raw = document.cookie.split(';').map((c) => c.trim()).find((c) => c.startsWith('geo_lang='))?.slice(9);
  return raw ? languageFromQuery(`?lang=${raw}`) : undefined;
}

export const useLanguage = (): Language => useAppStore((s) => s.language) ?? deviceLanguage();

/** Translates a French interface string into the given language. */
export const tr = (text: string, lang: Language) => translate(text, lang, DICTIONARIES[lang]);

/** Hook form for screens: `const t = useT(); t('Profil')`. */
export function useT() {
  const lang = useLanguage();
  return (text: string) => tr(text, lang);
}

/** Current language outside React (share sheets, system dialogs). */
export const currentLanguage = (): Language => useAppStore.getState().language ?? deviceLanguage();
