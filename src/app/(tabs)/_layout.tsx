import { Tabs } from 'expo-router';
import type { ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClubWatcher } from '@/components/club/ClubWatcher';
import { ProfileTabIcon } from '@/components/navigation/ProfileTabIcon';
import { TabScene, TabSwipe, type SkyTab } from '@/components/navigation/TabSwipe';
import { unreadClubAlerts } from '@/features/club/club';
import { RequestNotifier, usePending } from '@/components/notifications/RequestNotifier';
import { AnimatedIcon, Glass, TabBarSpaceContext, type IconName } from '@/components/ui';
import { useT } from '@/i18n';
import { useAppStore } from '@/store/useAppStore';
import { CharterGate } from '@/components/charter/CharterGate';
import { BusinessVerifier } from '@/components/business/BusinessVerifier';
import { colors, fontFamily, glass, layout, radius, shadow, spacing } from '@/theme';

/** Filled symbol for the active tab, outline otherwise (HIG › Tab bars: prefer filled symbols). */
const icon = (outline: IconName, filled: IconName) =>
  function TabIcon({ color, focused }: { color: unknown; focused: boolean }) {
    return <AnimatedIcon name={focused ? filled : outline} size={26} color={String(color)} />;
  };

type TabName = 'feed' | 'pets' | 'search' | 'missions' | 'agenda' | 'statistics' | 'profile';
/** Owner: Accueil · Recherche · Missions · Profil (the other routes are hidden). */
const OWNER_ORDER: TabName[] = ['pets', 'search', 'missions', 'profile', 'agenda', 'statistics', 'feed'];
/**
 * Pet Sitter (founder's request of 07/12/2026, after the UX review of 05/12/2026): Accueil (the feed of the pets they
 * follow) · Demandes · Agenda · Statistiques · Profil, on every screen size; the Portefeuille opens from the Profile.
 */
const SITTER_ORDER: TabName[] = ['feed', 'missions', 'agenda', 'statistics', 'profile', 'pets', 'search'];
/** The visible tabs, left to right, with the top colour of their part of the sky (founder's choice of 16/12/2026). */
const ownerSky = (): SkyTab[] => [
  { name: 'pets', sky: colors.skyLeaf },
  { name: 'search', sky: colors.skyWaterMint },
  { name: 'missions', sky: colors.skyHoney },
  { name: 'profile', sky: colors.skySage },
];
const sitterSky = (): SkyTab[] => [
  { name: 'feed', sky: colors.skyLeaf },
  { name: 'missions', sky: colors.skyHoney },
  { name: 'agenda', sky: colors.skyWaterMint },
  { name: 'statistics', sky: colors.skyBlueSage },
  { name: 'profile', sky: colors.skySage },
];

export default function TabsLayout() {
  const role = useAppStore((s) => s.role);
  const insets = useSafeAreaInsets();
  const t = useT();
  const isOwner = role !== 'sitter';
  // Floating island fixed above the home indicator (founder's request, 01/12/2026).
  const bottom = Math.max(insets.bottom, layout.tabBarInset);
  // The same floating island everywhere: iPhone, tablet and computer (founder's request, 07/12/2026: no more side
  // menu). On a wide window it stays a centred pill of at most `layout.tabBarMaxWidth`.
  const { width } = useWindowDimensions();
  const sideInset = Math.max(layout.tabBarInset, (width - layout.tabBarMaxWidth) / 2);
  const space = bottom + layout.tabBarHeight + spacing.md;
  // Requests and offers waiting for this member's answer: badge on the Demandes / Missions tab.
  const pending = usePending().length;
  const clubUnread = useAppStore((s) => unreadClubAlerts(s.clubWatch));
  const screens: Record<TabName, ReactNode> = {
    feed: <Tabs.Screen key="feed" name="feed" options={{ title: t('Accueil'), tabBarIcon: icon('mci:home-outline', 'mci:home'), href: isOwner ? null : undefined }} />,
    pets: <Tabs.Screen key="pets" name="pets" options={{ title: t('Accueil'), tabBarIcon: icon('mci:home-outline', 'mci:home'), href: isOwner ? undefined : null }} />,
    search: <Tabs.Screen key="search" name="search" options={{ title: t('Recherche'), tabBarIcon: icon('mci:magnify', 'mci:text-search'), href: isOwner ? undefined : null }} />,
    missions: (
      <Tabs.Screen
        key="missions"
        name="missions"
        options={{ title: t(isOwner ? 'Missions' : 'Demandes'), tabBarBadge: pending || undefined, tabBarBadgeStyle: { backgroundColor: colors.danger }, tabBarIcon: icon(isOwner ? 'mci:calendar-blank-outline' : 'mci:inbox-arrow-down-outline', isOwner ? 'mci:calendar-blank' : 'mci:inbox-arrow-down') }}
      />
    ),
    // Pet Sitter: the agenda (missions and holidays) is its own tab, apart from the requests.
    agenda: <Tabs.Screen key="agenda" name="agenda" options={{ title: t('Agenda'), tabBarIcon: icon('mci:calendar-month-outline', 'mci:calendar-month'), href: isOwner ? null : undefined }} />,
    // Pet Sitter: statistics, a tab everywhere (on the phone too since 05/12/2026, with the Pro tools inside).
    statistics: <Tabs.Screen key="statistics" name="statistics" options={{ title: t('Statistiques'), tabBarIcon: icon('mci:chart-box-outline', 'mci:chart-box'), href: isOwner ? null : undefined }} />,
    // Owner: unread Owner Club alerts (« Mes alertes » opens from the Profile).
    profile: <Tabs.Screen key="profile" name="profile" options={{ title: t('Profil'), tabBarBadge: (isOwner && clubUnread) || undefined, tabBarBadgeStyle: { backgroundColor: colors.danger }, tabBarIcon: ({ focused, color }) => <ProfileTabIcon focused={focused} color={String(color)} /> }} />,
  };
  return (
    <TabBarSpaceContext.Provider value={space}>
      <TabSwipe tabs={isOwner ? ownerSky() : sitterSky()} bottomSpace={space}>
      <Tabs
        screenLayout={({ children }) => <TabScene>{children}</TabScene>}
        screenOptions={{
          // Screens shift sideways when the tab changes, while the sky behind them slides (TabSwipe).
          animation: 'shift',
          tabBarPosition: 'bottom',
          tabBarLabelPosition: 'below-icon',
          headerShown: false,
          tabBarActiveTintColor: colors.tabActive,
          tabBarInactiveTintColor: colors.textSubtle,
          tabBarStyle: {
            position: 'absolute',
            left: sideInset,
            right: sideInset,
            bottom,
            height: layout.tabBarHeight,
            paddingTop: spacing.xs,
            paddingBottom: spacing.xs,
            borderRadius: radius.pill,
            borderTopWidth: 0,
            backgroundColor: 'transparent',
            ...shadow.floating,
          },
          tabBarBackground: () => <Glass radius={radius.pill} fill={glass.bar} />,
          tabBarItemStyle: { borderRadius: radius.pill },
          tabBarLabelStyle: { fontFamily: fontFamily.system, fontWeight: '500', fontSize: 10 },
          sceneStyle: { backgroundColor: 'transparent' },
        }}>
        {(isOwner ? OWNER_ORDER : SITTER_ORDER).map((name) => screens[name])}
      </Tabs>
      </TabSwipe>
      <RequestNotifier />
      {isOwner ? (
        <ClubWatcher />
      ) : (
        <>
          <CharterGate />
          <BusinessVerifier />
        </>
      )}
    </TabBarSpaceContext.Provider>
  );
}
