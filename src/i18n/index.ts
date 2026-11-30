import { getLocales } from 'expo-localization';

import { useAppStore } from '@/store/useAppStore';

import { PT } from './pt';
import { translate, type Language } from './translate';

export type { Language } from './translate';

export const LANGUAGES: { id: Language; label: string }[] = [
  { id: 'fr', label: 'Français' },
  { id: 'pt', label: 'Português' },
];

const DICTIONARIES: Record<Language, Record<string, string> | undefined> = { fr: undefined, pt: PT };

/** Until the member picks one in the settings: Portuguese on a Portuguese device, French otherwise. */
export function deviceLanguage(): Language {
  try {
    return getLocales()[0]?.languageCode === 'pt' ? 'pt' : 'fr';
  } catch {
    return 'fr';
  }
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
