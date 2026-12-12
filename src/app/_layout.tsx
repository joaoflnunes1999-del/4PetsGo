import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';

import { ExpandHost, setExpandReducedMotion } from '@/components/motion/ExpandHost';
import { AlertsCenter } from '@/components/notifications/AlertsCenter';
import { ServiceNotice } from '@/components/system/ServiceNotice';
import { UpdateBanner } from '@/components/system/UpdateBanner';
import { useLanguage } from '@/i18n';
import { applyLanguageFromUrl } from '@/lib/urlLanguage';
import { noteActivity, startAccountSync } from '@/store/accountSync';
import '@/store/drafts';
import { DeepLinkGate } from '@/components/navigation/DeepLinkGate';
import { EdgeSwipeBack } from '@/components/navigation/EdgeSwipeBack';
import { useHydrated } from '@/store/useAppStore';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
// Opened from the website in another language ("?lang=de"): that language from the first screen.
applyLanguageFromUrl();

/** Any screen that fails to render shows the calm "momentarily unavailable" card, with "Réessayer". */
export function ErrorBoundary({ retry }: { error: Error; retry: () => Promise<void> }) {
  return <ServiceNotice onRetry={() => void retry()} />;
}

export default function RootLayout() {
  // System font (San Francisco): nothing to load, only the persisted store.
  const ready = useHydrated();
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
  useEffect(() => noteActivity(), [path]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="pet/[id]/photo" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="story" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        {/* "Créer un compte" rises from the bottom of the entry screen (swipe up). */}
        <Stack.Screen name="onboarding/role" options={{ animation: 'slide_from_bottom' }} />
        {/* The showcase pages hand the logo over to the entry screen: a fade keeps it in place. */}
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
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
