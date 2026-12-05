import type { Tabs } from 'expo-router';
import { Fragment, useState, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { Logo } from '@/components/Logo';
import { Icon, Tappable, Text } from '@/components/ui';
import { sideNavWidth, type Breakpoint } from '@/features/layout/breakpoints';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing } from '@/theme';

import { ClubBadge } from '@/components/club/ClubBadge';
import { ProBadge } from '@/components/pro/ProBadge';

import { ProfileNavItem } from './ProfileNavItem';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/**
 * Web app on a tablet or a computer: the floating tab bar becomes a side navigation (same tabs, same icons,
 * same active colour). Desktop shows the labels; tablet keeps a narrow rail of icons with small labels.
 */
export function SideNav({ state, descriptors, emitter, navigateToTab, bp }: TabBarProps & { bp: Breakpoint }) {
  const wide = bp === 'desktop';
  const role = useAppStore((s) => s.role);
  const mySitter = useAppStore((s) => s.mySitter);
  // The 4PetsGo Pro tabs are grouped under one « Pro » entry, folded by default (UX review, rule 1, approved by the
  // founder on 05/12/2026): five main entries, then the group. It opens by itself when one of its tabs is shown.
  const isPro = (key: string) =>
    !!(descriptors[key].options as { pro?: boolean }).pro && !(descriptors[key].options as { hidden?: boolean }).hidden;
  const proKeys = state.routes.filter((r) => isPro(r.key)).map((r) => r.key);
  const proFocused = proKeys.includes(state.routes[state.index]?.key);
  const [proOpen, setProOpen] = useState(false);
  const groupOpen = proOpen || proFocused;
  const renderRoute = (route: (typeof state.routes)[number], index: number) => {
    const { options } = descriptors[route.key];
    // Tabs hidden for this role (href: null) are not shown.
    if ((options as { hidden?: boolean }).hidden) return null;
    const focused = state.index === index;
    const pro = isPro(route.key);
    if (pro && !groupOpen && route.key !== proKeys[0]) return null;
    const header =
      pro && route.key === proKeys[0] ? (
        <Tappable
          key="pro-group"
          accessibilityRole="button"
          accessibilityState={{ expanded: groupOpen }}
          accessibilityLabel={groupOpen ? 'Replier Pro' : 'Afficher Pro'}
          onPress={() => setProOpen(!groupOpen)}
          disabled={proFocused}
          testID="sidenav-pro-group"
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
            styles.item,
            styles.group,
            !wide && styles.itemRail,
            hovered && !proFocused ? styles.itemHover : null,
            pressed ? styles.pressed : null,
          ]}>
          <ProBadge compact />
          {wide ? (
            <Text variant="bodyStrong" color="textMuted" style={styles.label} numberOfLines={1}>
              Pro
            </Text>
          ) : null}
          <Icon name={groupOpen ? 'chevron-up' : 'chevron-down'} size={18} color="textMuted" />
        </Tappable>
      ) : null;
    if (pro && !groupOpen) return header;
    const label = typeof options.title === 'string' ? options.title : route.name;
    const color = focused ? colors.tabActive : colors.textMuted;
    const icon = options.tabBarIcon?.({ focused, color, size: 24 });
    const onPress = () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    };
    // Pet Sitter: the profile entry shows their photo, level, Pro seal and Paw Points progress.
    if (route.name === 'profile' && role === 'sitter' && mySitter) {
      return <ProfileNavItem key={route.key} sitter={mySitter} focused={focused} wide={wide} onPress={onPress} />;
    }
    return (
      <Fragment key={route.key}>
        {header}
        <Tappable
          accessibilityRole="tab"
          accessibilityState={{ selected: focused }}
          accessibilityLabel={label}
          onPress={onPress}
          testID={`sidenav-${route.name}`}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
            styles.item,
            !wide && styles.itemRail,
            focused ? styles.itemActive : hovered ? styles.itemHover : null,
            pressed ? styles.pressed : null,
          ]}>
          {icon ?? <Icon name="circle" size={24} color={color} />}
          <Text variant={wide ? 'bodyStrong' : 'caption'} raw style={[{ color }, wide && styles.label]} numberOfLines={1}>
            {label}
          </Text>
          {/* 4PetsGo Pro tabs carry the seal (founder's request, 03/12/2026). */}
          {pro ? <ProBadge compact testID={`sidenav-pro-${route.name}`} /> : null}
          {/* Owner Club tabs carry the crown seal. */}
          {(options as { club?: boolean }).club ? <ClubBadge compact testID={`sidenav-club-${route.name}`} /> : null}
          {options.tabBarBadge ? (
            <View style={styles.badge} accessibilityLabel={`${options.tabBarBadge}`}>
              <Text variant="badge" color="textInverse" raw>
                {String(options.tabBarBadge)}
              </Text>
            </View>
          ) : null}
        </Tappable>
      </Fragment>
    );
  };
  return (
    <View style={[styles.nav, { width: sideNavWidth(bp) }]} accessibilityRole="tablist">
      {/* The member's profile heads the menu (founder's request, 05/12/2026). */}
      {state.routes.map((route, index) => (route.name === 'profile' ? renderRoute(route, index) : null))}
      {state.routes.map((route, index) => {
        // The profile entry heads the menu, rendered apart (founder's request, 05/12/2026).
        if (route.name === 'profile') return null;
        return renderRoute(route, index);
      })}
      <View style={styles.spacer} />
      {/* The 4PetsGo logo at the bottom of the menu (founder's request, 05/12/2026). */}
      <View style={[styles.brand, !wide && styles.brandRail]} testID="sidenav-brand">
        <Logo size={wide ? 40 : 44} />
        {wide ? (
          <Text variant="title" raw>
            4PetsGo
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    height: '100%',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.border,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, marginTop: spacing.lg },
  spacer: { flex: 1 },
  brandRail: { justifyContent: 'center', paddingHorizontal: 0 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  itemRail: { flexDirection: 'column', gap: spacing.xxs, paddingHorizontal: spacing.xs, borderRadius: radius.lg },
  itemActive: { backgroundColor: colors.brandSurface },
  itemHover: { backgroundColor: colors.groupedBackground },
  pressed: { opacity: 0.7 },
  group: { marginTop: spacing.sm },
  label: { flexShrink: 1 },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.danger,
  },
});
