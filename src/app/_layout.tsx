import { Stack, router, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';

import { ExpandHost, setExpandReducedMotion } from '@/components/motion/ExpandHost';
import { AlertsCenter } from '@/components/notifications/AlertsCenter';
import { ServiceNotice } from '@/components/system/ServiceNotice';
import { UpdateBanner } from '@/components/system/UpdateBanner';
import { retryLanguage, useLanguage, useLanguageReady } from '@/i18n';
import { applyLanguageFromUrl } from '@/lib/urlLanguage';
import { noteActivity, startAccountSync } from '@/store/accountSync';
import '@/store/drafts';
import { DeepLinkGate } from '@/components/navigation/DeepLinkGate';
import { EdgeSwipeBack } from '@/components/navigation/EdgeSwipeBack';
import { switchTheme, themeStarted } from '@/components/system/themeSwitch';
import { effectiveTheme, shownTheme, themeReturnTo } from '@/features/theme/themePref';
import { captureError, installErrorCapture, setErrorScreen } from '@/lib/errorCapture';
import { useAppStore, useHydrated } from '@/store/useAppStore';
import { colors, themeMode } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
// Opened from the website in another language ("?lang=de"): that language from the first screen.
applyLanguageFromUrl();
// App errors go to the admin's « Bugs » (31/12/2026).
installErrorCapture();

/** Any screen that fails to render shows the calm "momentarily unavailable" card, with "Réessayer". */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  // The admin's « Bugs » hear of it (support desk, 31/12/2026).
  useEffect(() => captureError(error), [error]);
  return <ServiceNotice onRetry={() => void retry()} />;
}

export default function RootLayout() {
  // System font (San Francisco): nothing to load, only the persisted store and the dictionary of the member's language
  // (downloaded alone, speed review of 30/12/2026). Waited for once: a later language change keeps the screens.
  const hydrated = useHydrated();
  const language = useLanguageReady();
  const [started, setStarted] = useState(false);
  const ready = started || (hydrated && language === 'ready');
  if (ready && !started) setStarted(true);
  const reduced = useReducedMotion();
  useEffect(() => setExpandReducedMotion(reduced), [reduced]);
  // The page says which language it shows (it said « fr » in every language: Safari then « translated » a page
  // already in Portuguese and wrote « dinheiros » for « Passeios », founder's report of 12/12/2026).
  const lang = useLanguage();
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.lang = lang === 'pt' ? 'pt-PT' : lang;
  }, [lang]);

  useEffect(() => {
    if (!ready) return;
    SplashScreen.hideAsync().catch(() => {});
    // Signed-in member: the account follows on Supabase (no-op without a project).
    startAccountSync();
  }, [ready]);
  // « Online » for the admin dashboard: the member opens a screen (at most one write every 2 minutes).
  const path = usePathname();
  useEffect(() => {
    noteActivity();
    setErrorScreen(path);
  }, [path]);

  // Night mode (18/12/2026): the member's choice, or the phone's setting in automatic mode. A change remounts the
  // screens under a new key (their styles are made once per render tree), then returns to the same page.
  const pref = useAppStore((s) => s.theme);
  const system = useColorScheme();
  const mode = shownTheme(effectiveTheme(pref, system), themeMode(), path, themeStarted());
  // The page to come back to after the remount, while the switch lasts (also motion rule 6).
  const [switching, setSwitching] = useState<{ to: string | null } | null>(null);
  if (ready && switchTheme(mode)) setSwitching({ to: themeReturnTo(path, Platform.OS === 'web' && typeof window !== 'undefined' ? window.location : undefined) });
  useEffect(() => {
    if (switching === null) return;
    if (switching.to && switching.to !== '/') router.replace(switching.to as never);
    // Rule 6: the return to the same page has no slide or fade (the screens below have animation 'none' meanwhile).
    // Reduced motion is no longer forced: an endless animation started in that window stayed still until the page
    // was reloaded (founder's report of 26/12/2026: after day ↔ night, nothing moved any more).
    const t = setTimeout(() => setSwitching(null), 400);
    return () => clearTimeout(t);
  }, [switching]);

  if (!ready) return hydrated && language === 'failed' ? <ServiceNotice onRetry={retryLanguage} /> : null;

  return (
    <GestureHandlerRootView key={mode} style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, ...(switching ? { animation: 'none' } : null) }}>
        <Stack.Screen name="pet/[id]/photo" options={{ presentation: 'fullScreenModal', animation: switching ? 'none' : 'fade' }} />
        <Stack.Screen name="story" options={{ presentation: 'fullScreenModal', animation: switching ? 'none' : 'fade' }} />
        {/* "Créer un compte" rises from the bottom of the entry screen (swipe up). */}
        <Stack.Screen name="onboarding/role" options={{ animation: switching ? 'none' : 'slide_from_bottom' }} />
        {/* The showcase pages hand the logo over to the entry screen: a fade keeps it in place. */}
        <Stack.Screen name="welcome" options={{ animation: switching ? 'none' : 'fade' }} />
      </Stack>
      {/* A member page opened without an account: sign-in first, then that page (UX review, rule 15). */}
      <DeepLinkGate />
      <UpdateBanner />
      <AlertsCenter />
      {/* Photos and cards that grow into their screen (UX law 2). */}
      <ExpandHost />
      <EdgeSwipeBack />
    </GestureHandlerRootView>
  );
}
