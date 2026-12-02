import { Platform } from 'react-native';

import { languageFromQuery } from '@/i18n/translate';
import { useAppStore } from '@/store/useAppStore';

/**
 * Web app opened from 4petsgo.com: "?lang=de" sets the app's language (saved like a choice in Settings), as soon as
 * the saved state is loaded and before the first screen (founder's request, 02/12/2026: the pages after
 * "Me connecter" stay in the website's language). Expo Router keeps the parameter in the address, so a reload of
 * that page does not apply it again: the language chosen in Settings meanwhile stays.
 */
const isReload = () => {
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    return nav?.type === 'reload' || nav?.type === 'back_forward';
  } catch {
    return false;
  }
};

export function applyLanguageFromUrl(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  const lang = languageFromQuery(window.location.search);
  if (!lang || isReload()) return;
  const apply = () => useAppStore.getState().setLanguage(lang);
  if (useAppStore.persist.hasHydrated()) apply();
  else {
    const stop = useAppStore.persist.onFinishHydration(() => {
      stop();
      apply();
    });
  }
}
