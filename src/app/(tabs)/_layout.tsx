import { Tabs } from 'expo-router';

import { Icon, type IconName } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { colors, fontFamily } from '@/theme';

/** Filled symbol for the active tab, outline otherwise (HIG › Tab bars: prefer filled symbols). */
const icon = (outline: IconName, filled: IconName) =>
  function TabIcon({ color, focused }: { color: unknown; focused: boolean }) {
    return <Icon name={focused ? filled : outline} size={26} color={String(color)} />;
  };

export default function TabsLayout() {
  const role = useAppStore((s) => s.role);
  const isOwner = role !== 'sitter';
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.tabActive,
        tabBarInactiveTintColor: colors.textSubtle,
        // iOS tab bar: white, hairline separator, monochrome with the active tab in black.
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 84, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: fontFamily.bodyMedium, fontWeight: '500', fontSize: 10 },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen name="pets" options={{ title: 'Accueil', tabBarIcon: icon('mci:home-outline', 'mci:home'), href: isOwner ? undefined : null }} />
      <Tabs.Screen name="search" options={{ title: 'Recherche', tabBarIcon: icon('mci:magnify', 'mci:text-search'), href: isOwner ? undefined : null }} />
      <Tabs.Screen name="missions" options={{ title: isOwner ? 'Missions' : 'Demandes', tabBarIcon: icon('mci:calendar-blank-outline', 'mci:calendar-blank') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: icon('mci:account-outline', 'mci:account') }} />
    </Tabs>
  );
}
