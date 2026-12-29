import { router } from 'expo-router';
import { Platform } from 'react-native';

import type { IconName } from '@/components/ui';
import { DEMO_MODE } from '@/config/demo';
import { currencyFor, formatMoney } from '@/features/pricing/pricing';
import { PRO_PRICE_CENTS, isProActive } from '@/features/pro/pro';
import { getCity } from '@/features/sitters/cities';
import { useAppStore } from '@/store/useAppStore';

import { AdCarousel, type AdSlide } from './HomeAdBanner';

/**
 * The Pet Sitters' advertising banner (founder's request, 04/12/2026, as the Owners' one): 4PetsGo Pro for free
 * Pet Sitters (« Merci d'être Pro » once subscribed), the stories (08/12/2026), then advice that brings more and better missions. Every
 * slide leads somewhere real. Shown at the top of their Profile, where the Pro card used to be; like it, it never names the commission
 * (founder's rule for the Profile tab).
 */
// Every 4PetsGo Pro slide has the Owner Club look (founder's request, 16-17/12/2026): unedited photo, gold label, ticks, gold button.
const PRO_PHOTO = { photo: require('@/assets/images/tips/pro-friends.jpg'), photoTop: { phone: '60%', wide: '60%' }, photoAlt: 'Un chat et un chien allongés dans l’herbe' };
const STORY_PHOTO = { photo: require('@/assets/images/tips/pro-story.jpg'), photoTop: { phone: '45%', wide: '40%' }, photoAlt: 'Un chien heureux sur un chemin' };
const STORY_CHIPS = ['Visible 24 h', 'Propriétaires à 30 km'];

export function SitterAdBanner({ onPublishStory }: { onPublishStory?: () => void }) {
  const sitter = useAppStore((s) => s.mySitter);
  const pro = isProActive(sitter?.proUntil);
  const slides: AdSlide[] = [
    // Pro can be bought on the web for now (Apple In-App Purchase on the iPhone comes later).
    ...(sitter && !pro && (Platform.OS === 'web' || DEMO_MODE)
      ? [
          {
            // Same premium look as the Owner Club slide (founder's request, 16/12/2026).
            id: 'pro',
            kind: 'pro' as const,
            icon: 'mci:check-decagram' as IconName,
            title: 'Gagnez plus à chaque mission',
            body: 'Tout ce que vous gagnez est à vous, avec plus de visibilité et l’Agenda Plus.',
            chips: ['Tout est à vous', 'Plus de visibilité', 'Agenda Plus'],
            cta: `Passer à Plus · ${formatMoney(PRO_PRICE_CENTS.monthly, currencyFor(getCity(sitter.cityId).country))} / mois`,
            onPress: () => router.push('/pro'),
            ...PRO_PHOTO,
          },
        ]
      : []),
    // Stories bring a Pet Sitter to more Owners (founder's request, 08/12/2026): publish one (Pro), or discover Pro.
    pro
      ? { id: 'stories', kind: 'pro' as const, icon: 'clock' as IconName, title: 'Publiez une story', body: 'Montrez votre travail : les propriétaires à moins de 30 km la voient pendant 24 h.', chips: STORY_CHIPS, cta: 'Publier une story', onPress: () => onPublishStory?.(), ...STORY_PHOTO }
      : { id: 'stories', kind: 'pro' as const, icon: 'clock' as IconName, title: 'Faites-vous connaître avec les stories', body: 'Avec 4PetsGo Plus, vos stories arrivent aux propriétaires à moins de 30 km.', chips: STORY_CHIPS, cta: 'Découvrir 4PetsGo Plus', onPress: () => router.push('/pro'), ...STORY_PHOTO },
    ...(pro
      ? [{ id: 'pro-member', kind: 'pro' as const, icon: 'mci:check-decagram' as IconName, title: 'Merci d’être membre Plus', body: 'Tous vos avantages Plus sont actifs.', chips: ['Plus de visibilité', 'Agenda Plus', 'Statistiques complètes'], cta: 'Mes avantages', onPress: () => router.push('/pro'), ...PRO_PHOTO }]
      : []),
    { id: 'answer', kind: 'tip', icon: 'zap', title: 'Répondez vite', body: 'Les propriétaires choisissent souvent le premier Pet Sitter qui répond.', cta: 'Mes demandes', onPress: () => router.push('/missions'), photo: require('@/assets/images/tips/answer.jpg'), photoAlt: 'Un Pet Sitter en promenade avec plusieurs chiens' },
    { id: 'agenda', kind: 'tip', icon: 'calendar', title: 'Un agenda à jour', body: 'Bloquez vos vacances : vous ne recevez que des demandes possibles.', cta: 'Bloquer mes vacances', onPress: () => router.push('/agenda'), photo: require('@/assets/images/tips/holidays.jpg'), photoAlt: 'Un chien heureux à la plage' },
    { id: 'first-night', kind: 'tip', icon: 'moon', title: 'La First Night Update', body: 'Envoyez-la après la remise : jusqu’à 10 Paw Points et un propriétaire rassuré.', cta: 'Mes demandes', onPress: () => router.push('/missions'), photo: require('@/assets/images/tips/night-dog.jpg'), photoAlt: 'Un chien endormi sur un lit' },
    { id: 'profile', kind: 'tip', icon: 'user', title: 'Un profil qui inspire confiance', body: 'Une photo souriante et une présentation complète rassurent les propriétaires.', cta: 'Modifier mon profil', onPress: () => router.push('/profile/edit'), photo: require('@/assets/images/tips/trust.jpg'), photoAlt: 'Un homme qui serre son chien dans ses bras' },
  ];
  return <AdCarousel slides={slides} testID="sitter-banner" />;
}
