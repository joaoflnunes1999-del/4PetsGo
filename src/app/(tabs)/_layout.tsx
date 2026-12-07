import { Tabs } from 'expo-router';
import type { ReactNode } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClubWatcher } from '@/components/club/ClubWatcher';
import { ProfileTabIcon } from '@/components/navigation/ProfileTabIcon';
import { SideNav } from '@/components/navigation/SideNav';
import { unreadClubAlerts } from '@/features/club/club';
import { RequestNotifier, usePending } from '@/components/notifications/RequestNotifier';
import { AnimatedIcon, TabBarSpaceContext, type IconName } from '@/components/ui';
import { useT } from '@/i18n';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useAppStore } from '@/store/useAppStore';
import { colors, fontFamily, layout, radius, shadow, spacing } from '@/theme';

/** Filled symbol for the active tab, outline otherwise (HIG › Tab bars: prefer filled symbols). */
const icon = (outline: IconName, filled: IconName) =>
  function TabIcon({ color, focused }: { color: unknown; focused: boolean }) {
    return <AnimatedIcon name={focused ? filled : outline} size={26} color={String(color)} />;
  };

type TabName = 'feed' | 'pets' | 'search' | 'missions' | 'agenda' | 'statistics' | 'clients' | 'revenues' | 'showcase' | 'wallet' | 'profile' | 'planner' | 'alerts' | 'savings';
/** Owner: Accueil · Recherche · Missions · Profil, then the Owner Club tabs (side menu only, with the crown seal). */
const OWNER_ORDER: TabName[] = ['pets', 'search', 'missions', 'profile', 'planner', 'alerts', 'savings', 'agenda', 'statistics', 'clients', 'revenues', 'showcase', 'wallet', 'feed'];
/**
 * Pet Sitter (founder's request of 07/12/2026, after the UX review of 05/12/2026): Accueil (the feed of the pets they
 * follow) · Demandes · Agenda · Statistiques · Profil on the phone; the Portefeuille opens from the Profile there and
 * stays in the side menu on a tablet or computer, with the Pro tabs folded under « Pro ».
 */
const SITTER_ORDER: TabName[] = ['feed', 'missions', 'agenda', 'statistics', 'wallet', 'profile', 'clients', 'revenues', 'showcase', 'pets', 'search', 'planner', 'alerts', 'savings'];

/** Tab option read by the side menu: shows the « Pro » seal next to the label. */
const PRO = { pro: true } as object;
/** Tab option read by the side menu: shows the Owner Club seal (crown) next to the label. */
const CLUB = { club: true } as object;

export default function TabsLayout() {
  const role = useAppStore((s) => s.role);
  const insets = useSafeAreaInsets();
  const t = useT();
  const isOwner = role !== 'sitter';
  // Floating island fixed above the home indicator (founder's request, 01/12/2026).
  const bottom = Math.max(insets.bottom, layout.tabBarInset);
  // Web app on a tablet or computer: side navigation instead of the floating island (iPhone unchanged).
  const bp = useBreakpoint();
  const side = bp !== 'phone';
  const space = side ? 0 : bottom + layout.tabBarHeight + spacing.md;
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
    // Pet Sitter, side menu only: « Mes clients » and « Mes revenus » (4PetsGo Pro, with its seal in the menu).
    clients: <Tabs.Screen key="clients" name="clients" options={{ title: t('Mes clients'), tabBarIcon: icon('mci:account-group-outline', 'mci:account-group'), href: !isOwner && side ? undefined : null, ...PRO }} />,
    revenues: <Tabs.Screen key="revenues" name="revenues" options={{ title: t('Mes revenus'), tabBarIcon: icon('mci:finance', 'mci:finance'), href: !isOwner && side ? undefined : null, ...PRO }} />,
    showcase: <Tabs.Screen key="showcase" name="showcase" options={{ title: t('Ma vitrine'), tabBarIcon: icon('mci:storefront-outline', 'mci:storefront'), href: !isOwner && side ? undefined : null, ...PRO }} />,
    // Pet Sitter: the wallet (held and available pay), founder's request of 02/12/2026.
    wallet: <Tabs.Screen key="wallet" name="wallet" options={{ title: t('Portefeuille'), tabBarIcon: icon('mci:wallet-outline', 'mci:wallet'), href: !isOwner && side ? undefined : null }} />,
    // Owner, side menu only: « Mes alertes » and « Mes économies » (Owner Club, with its crown seal in the menu).
    planner: <Tabs.Screen key="planner" name="planner" options={{ title: t('Planifier mes vacances'), tabBarIcon: icon('mci:calendar-heart', 'mci:calendar-heart'), href: isOwner && side ? undefined : null, ...CLUB }} />,
    alerts: <Tabs.Screen key="alerts" name="alerts" options={{ title: t('Mes alertes'), tabBarBadge: (isOwner && clubUnread) || undefined, tabBarIcon: icon('mci:bell-outline', 'mci:bell'), href: isOwner && side ? undefined : null, ...CLUB }} />,
    savings: <Tabs.Screen key="savings" name="savings" options={{ title: t('Mes économies'), tabBarIcon: icon('mci:piggy-bank-outline', 'mci:piggy-bank'), href: isOwner && side ? undefined : null, ...CLUB }} />,
    profile: <Tabs.Screen key="profile" name="profile" options={{ title: t('Profil'), tabBarIcon: ({ focused, color }) => <ProfileTabIcon focused={focused} color={String(color)} /> }} />,
  };
  return (
    <TabBarSpaceContext.Provider value={space}>
      <Tabs
        tabBar={side ? (props) => <SideNav {...props} bp={bp} /> : undefined}
        screenOptions={{
          tabBarPosition: side ? 'left' : 'bottom',
          headerShown: false,
          tabBarActiveTintColor: colors.tabActive,
          tabBarInactiveTintColor: colors.textSubtle,
          tabBarStyle: {
            position: 'absolute',
            left: layout.tabBarInset,
            right: layout.tabBarInset,
            bottom,
            height: layout.tabBarHeight,
            paddingTop: spacing.xs,
            paddingBottom: spacing.xs,
            borderRadius: radius.pill,
            borderTopWidth: 0,
            backgroundColor: colors.surface,
            ...shadow.floating,
          },
          tabBarItemStyle: { borderRadius: radius.pill },
          tabBarLabelStyle: { fontFamily: fontFamily.bodyMedium, fontWeight: '500', fontSize: 10 },
          sceneStyle: { backgroundColor: colors.background },
        }}>
        {(isOwner ? OWNER_ORDER : SITTER_ORDER).map((name) => screens[name])}
      </Tabs>
      <RequestNotifier />
      {isOwner ? <ClubWatcher /> : null}
    </TabBarSpaceContext.Provider>
  );
}
