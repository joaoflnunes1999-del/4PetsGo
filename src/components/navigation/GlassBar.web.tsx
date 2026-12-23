import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { View } from 'react-native';

import { GlassTabBar } from '@/components/liquid-glass/glass-tab-bar';
import { Text } from '@/components/ui';
import { useT } from '@/i18n';
import { colors, radius, themedStyles } from '@/theme';

/**
 * Web beta (23/12/2026): the floating tab bar is Liquid Glass UI's GlassTabBar (the selection lifts into a lens and
 * follows a drag, the bar swells under the press). The routes, titles, icons and badges come from the app's Tabs
 * (`(tabs)/_layout.tsx`), unchanged; badges are drawn over the bar, which has none of its own.
 */
function Bar({ state, descriptors, navigateToTab, insets }: BottomTabBarProps) {
  const t = useT();
  const routes = state.routes.filter((r) => !(descriptors[r.key].options as { hidden?: boolean }).hidden);
  const current = state.routes[state.index]?.key;
  const items = routes.map((r) => {
    const o = descriptors[r.key].options;
    const focused = r.key === current;
    return {
      value: r.key,
      label: String(o.title ?? r.name),
      icon: o.tabBarIcon?.({ focused, color: 'currentColor', size: 26 }) ?? null,
      badge: o.tabBarBadge,
    };
  });
  const go = (key: string) => {
    if (routes.some((x) => x.key === key)) navigateToTab(key);
  };
  return (
    <View style={[styles.place, { bottom: Math.max(insets.bottom, 16) }]} pointerEvents="box-none">
      <View style={styles.inner}>
        <GlassTabBar
          aria-label={t('Onglets')}
          items={items.map(({ value, label, icon }) => ({ value, label, icon }))}
          value={current}
          onValueChange={go}
          style={{ ['--tab-bar-accent' as string]: colors.tabActive, color: colors.textSubtle }}
        />
        <View style={styles.badges} pointerEvents="none">
          {items.map((i) => (
            <View key={i.value} style={styles.cell}>
              {i.badge ? (
                <View style={styles.badge}>
                  <Text variant="caption" color="textInverse" raw style={styles.badgeText}>
                    {String(i.badge)}
                  </Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

export const glassTabBar = (props: BottomTabBarProps) => <Bar {...props} />;

const styles = themedStyles(() => ({
  place: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  inner: { maxWidth: '100%' },
  badges: { position: 'absolute', top: 4, left: 8, right: 8, flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center' },
  badge: { marginLeft: 26, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: radius.pill, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
}));
