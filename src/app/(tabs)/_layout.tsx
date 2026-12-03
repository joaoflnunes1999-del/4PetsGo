import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SideNav } from '@/components/navigation/SideNav';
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
        <Tabs.Screen name="pets" options={{ title: t('Accueil'), tabBarIcon: icon('mci:home-outline', 'mci:home'), href: isOwner ? undefined : null }} />
        <Tabs.Screen name="search" options={{ title: t('Recherche'), tabBarIcon: icon('mci:magnify', 'mci:text-search'), href: isOwner ? undefined : null }} />
        <Tabs.Screen
          name="missions"
          options={{ title: t(isOwner ? 'Missions' : 'Demandes'), tabBarBadge: pending || undefined, tabBarBadgeStyle: { backgroundColor: colors.danger }, tabBarIcon: icon(isOwner ? 'mci:calendar-blank-outline' : 'mci:inbox-arrow-down-outline', isOwner ? 'mci:calendar-blank' : 'mci:inbox-arrow-down') }}
        />
        {/* Pet Sitter: the agenda (missions and holidays) is its own tab, apart from the requests. */}
        <Tabs.Screen name="agenda" options={{ title: t('Agenda'), tabBarIcon: icon('mci:calendar-month-outline', 'mci:calendar-month'), href: isOwner ? null : undefined }} />
        {/* Pet Sitter: the wallet (held and available pay), founder's request of 02/12/2026. */}
        <Tabs.Screen name="wallet" options={{ title: t('Portefeuille'), tabBarIcon: icon('mci:wallet-outline', 'mci:wallet'), href: isOwner ? null : undefined }} />
        {/* Pet Sitter, side menu only (tablet, computer): statistics (founder's request, 03/12/2026). The phone opens them from the Profile. */}
        <Tabs.Screen name="statistics" options={{ title: t('Statistiques'), tabBarIcon: icon('mci:chart-box-outline', 'mci:chart-box'), href: !isOwner && side ? undefined : null }} />
        <Tabs.Screen name="profile" options={{ title: t('Profil'), tabBarIcon: icon('mci:account-outline', 'mci:account') }} />
      </Tabs>
      <RequestNotifier />
    </TabBarSpaceContext.Provider>
  );
}
