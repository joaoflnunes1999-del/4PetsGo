import { router } from 'expo-router';
import { Platform } from 'react-native';

import type { IconName } from '@/components/ui';
import { DEMO_MODE } from '@/config/demo';
import { isProActive } from '@/features/pro/pro';
import { useAppStore } from '@/store/useAppStore';

import { AdCarousel, type AdSlide } from './HomeAdBanner';

/**
 * The Pet Sitters' advertising banner (founder's request, 04/12/2026, as the Owners' one): 4PetsGo Pro for free
 * Pet Sitters (« Merci d'être Pro » once subscribed), then advice that brings more and better missions. Every
 * slide leads somewhere real. Shown at the top of their Profile, where the Pro card used to be; like it, it never names the commission
 * (founder's rule for the Profile tab).
 */
export function SitterAdBanner() {
  const sitter = useAppStore((s) => s.mySitter);
  const pro = isProActive(sitter?.proUntil);
  const slides: AdSlide[] = [
    // Pro can be bought on the web for now (Apple In-App Purchase on the iPhone comes later).
    ...(!pro && (Platform.OS === 'web' || DEMO_MODE)
      ? [{ id: 'pro', kind: 'pro' as const, icon: 'mci:check-decagram' as IconName, title: 'Gagnez plus à chaque mission', body: 'Tout ce que vous gagnez est à vous, avec plus de visibilité et l’Agenda Pro.', cta: 'Découvrir', onPress: () => router.push('/pro') }]
      : []),
    ...(pro
      ? [{ id: 'pro-member', kind: 'pro' as const, icon: 'mci:check-decagram' as IconName, title: 'Merci d’être Pro', body: 'Tous vos avantages Pro sont actifs.', cta: 'Mes avantages', onPress: () => router.push('/pro') }]
      : []),
    { id: 'answer', kind: 'tip', icon: 'zap', title: 'Répondez vite', body: 'Les propriétaires choisissent souvent le premier Pet Sitter qui répond.', cta: 'Mes demandes', onPress: () => router.push('/missions') },
    { id: 'agenda', kind: 'tip', icon: 'calendar', title: 'Un agenda à jour', body: 'Bloquez vos vacances : vous ne recevez que des demandes possibles.', cta: 'Bloquer mes vacances', onPress: () => router.push('/agenda') },
    { id: 'first-night', kind: 'tip', icon: 'moon', title: 'La First Night Update', body: 'Envoyez-la après la remise : jusqu’à 10 Paw Points et un propriétaire rassuré.', cta: 'Mes demandes', onPress: () => router.push('/missions') },
    { id: 'profile', kind: 'tip', icon: 'user', title: 'Un profil qui inspire confiance', body: 'Une photo souriante et une présentation complète rassurent les propriétaires.', cta: 'Modifier mon profil', onPress: () => router.push('/profile/edit') },
  ];
  return <AdCarousel slides={slides} testID="sitter-banner" />;
}
