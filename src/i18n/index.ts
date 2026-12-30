import { getLocales } from 'expo-localization';
import { create } from 'zustand';

import { useAppStore } from '@/store/useAppStore';

import { languageFromCode, languageFromQuery, translate, type Dictionary, type Language } from './translate';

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

/**
 * Only the member's language is downloaded (speed review of 30/12/2026: the six dictionaries, about 1.2 MB, were all
 * in the code loaded before the first screen). French is the source and needs none.
 */
const LOADERS: Record<Exclude<Language, 'fr'>, () => Promise<Dictionary>> = {
  pt: () => import('./pt').then((m) => m.PT),
  en: () => import('./en').then((m) => m.EN),
  es: () => import('./es').then((m) => m.ES),
  de: () => import('./de').then((m) => m.DE),
  nl: () => import('./nl').then((m) => m.NL),
  it: () => import('./it').then((m) => m.IT),
};
const DICTIONARIES: Partial<Record<Language, Dictionary>> = {};

/** The language shown: the chosen one once its dictionary is here (a change waits for it, never French meanwhile). */
const useShown = create<{ lang?: Language; failed?: Language }>(() => ({}));
const chosen = (): Language => useAppStore.getState().language ?? deviceLanguage();
function show(lang: Language) {
  if (lang === 'fr' || DICTIONARIES[lang]) {
    useShown.setState({ lang });
    return;
  }
  useShown.setState({ failed: undefined });
  LOADERS[lang]().then(
    (dict) => {
      DICTIONARIES[lang] = dict;
      if (chosen() === lang) useShown.setState({ lang });
    },
    // No network for the download: said on screen (« Réessayer »), never another language in silence.
    () => useShown.setState({ failed: lang }),
  );
}

/** « Réessayer » after a failed download of the chosen language. */
export const retryLanguage = () => show(chosen());
let following = false;
function followLanguage() {
  if (following) return;
  following = true;
  show(chosen());
  useAppStore.subscribe((s, prev) => {
    if (s.language !== prev.language) show(chosen());
  });
}

/** The language of the first screen: ready, still downloading, or failed (the root layout waits for it, like the saved data). */
export function useLanguageReady(): 'ready' | 'loading' | 'failed' {
  followLanguage();
  const { lang, failed } = useShown();
  const want = chosen();
  return lang === want ? 'ready' : failed === want ? 'failed' : 'loading';
}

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

export const useLanguage = (): Language => {
  followLanguage();
  return useShown((s) => s.lang) ?? 'fr';
};

/** Translates a French interface string into the given language. */
export const tr = (text: string, lang: Language) => translate(text, lang, DICTIONARIES[lang]);

/** Hook form for screens: `const t = useT(); t('Profil')`. */
export function useT() {
  const lang = useLanguage();
  return (text: string) => tr(text, lang);
}

/** Current language outside React (share sheets, system dialogs). */
export const currentLanguage = (): Language => useAppStore.getState().language ?? deviceLanguage();
