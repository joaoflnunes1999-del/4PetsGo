import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SideNav } from '@/components/navigation/SideNav';
import { Icon, type IconName, TabBarSpaceContext } from '@/components/ui';
import { useT } from '@/i18n';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useAppStore } from '@/store/useAppStore';
import { colors, fontFamily, layout, radius, shadow, spacing } from '@/theme';

/** Filled symbol for the active tab, outline otherwise (HIG › Tab bars: prefer filled symbols). */
const icon = (outline: IconName, filled: IconName) =>
  function TabIcon({ color, focused }: { color: unknown; focused: boolean }) {
    return <Icon name={focused ? filled : outline} size={26} color={String(color)} />;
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
        <Tabs.Screen name="missions" options={{ title: t(isOwner ? 'Missions' : 'Demandes'), tabBarIcon: icon('mci:calendar-blank-outline', 'mci:calendar-blank') }} />
        <Tabs.Screen name="profile" options={{ title: t('Profil'), tabBarIcon: icon('mci:account-outline', 'mci:account') }} />
      </Tabs>
    </TabBarSpaceContext.Provider>
  );
}
