import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Tappable, Text } from '@/components/ui';
import { LANGUAGES, useLanguage } from '@/i18n';
import type { Language } from '@/i18n/translate';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useAppStore } from '@/store/useAppStore';
import { colors, layout, radius, shadow, spacing, themedStyles } from '@/theme';

/** The site's sections, as in its menu (site-src/index.template.html). */
const SECTIONS = [
  { label: 'Services', anchor: 'services' },
  { label: 'Confiance', anchor: 'confiance' },
  { label: 'Comment ça marche', anchor: 'comment' },
  { label: 'Pet Sitter', anchor: 'pet-sitters' },
  { label: 'Questions', anchor: 'faq' },
] as const;

export const ISLAND_HEIGHT = { wide: 64, phone: 56 } as const;
/** Folded while the page goes down (site/landing.css `.nav.compact`). */
const COMPACT_HEIGHT = { wide: 54, phone: 48 } as const;
const LOGO = { wide: 38, phone: 34, compact: 34 } as const;
/** The iOS sheet curve the site uses for its island. */
const FOLD = { duration: 550, easing: Easing.bezier(0.32, 0.72, 0, 1) };
/** Room a page leaves above its content for the island. */
export const useIslandSpace = () => {
  const insets = useSafeAreaInsets();
  return insets.top + spacing.md + (useBreakpoint() === 'phone' ? ISLAND_HEIGHT.phone : ISLAND_HEIGHT.wide);
};

/** The site's home in a language (French at the root, the others under /<lang>/). */
const siteHome = (lang: Language) => (lang === 'fr' ? '/' : `/${lang}/`);

/** A page of the site (outside the app): a full page load on the web, the browser on the iPhone. */
function openSite(path: string) {
  if (Platform.OS === 'web') window.location.assign(path);
  else void Linking.openURL(`https://4petsgo.com${path}`);
}

/** The site remembers the visitor's choice too (its own cookie, as site/landing.js writes it). */
function rememberSiteLanguage(l: Language) {
  if (Platform.OS === 'web') document.cookie = `lang=${l}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
}

/**
 * The site's floating island (founder's request of 10/12/2026), on the pages a visitor reaches from 4petsgo.com: the
 * logo back to the site, its sections on a wide screen, the language globe, « Me connecter » and « Créer un compte »,
 * the same functions as the header of the home page. Fixed at the top; the page scrolls under it.
 */
export function SiteIsland({ onNavigate, compact = false }: { onNavigate?: () => void; compact?: boolean }) {
  const insets = useSafeAreaInsets();
  const wide = useBreakpoint() !== 'phone';
  const lang = useLanguage();
  const [menu, setMenu] = useState(false);
  // Folded, the island is only as wide as the logo, the globe and the buttons, centred: the width animates between
  // its two real sizes (the row and the right group are measured), like the site's --island-full / --island-compact.
  const [rowWidth, setRowWidth] = useState(0);
  const [rightWidth, setRightWidth] = useState(0);
  const reduced = useReducedMotion();
  const pad = wide ? { left: spacing.md, right: spacing.sm } : { left: spacing.sm, right: spacing.xs };
  const full = Math.min(rowWidth, layout.siteIslandMaxWidth);
  const small = Math.min(full, Math.ceil(pad.left + LOGO.compact + (wide ? spacing.md : spacing.xs) + rightWidth + pad.right));
  const folded = compact && rowWidth > 0 && rightWidth > 0;
  const width = useSharedValue(0);
  const height = useSharedValue<number>(ISLAND_HEIGHT.phone);
  const logo = useSharedValue<number>(LOGO.phone);
  useEffect(() => {
    const timing = reduced ? { duration: 0 } : FOLD;
    const first = width.value === 0;
    width.value = first ? (folded ? small : full) : withTiming(folded ? small : full, timing);
    height.value = withTiming(folded ? COMPACT_HEIGHT[wide ? 'wide' : 'phone'] : ISLAND_HEIGHT[wide ? 'wide' : 'phone'], timing);
    logo.value = withTiming(folded ? LOGO.compact : LOGO[wide ? 'wide' : 'phone'], timing);
  }, [folded, full, small, wide, reduced, width, height, logo]);
  const islandStyle = useAnimatedStyle(() => (width.value > 0 ? { width: width.value, height: height.value } : { height: height.value }));
  const logoStyle = useAnimatedStyle(() => ({ width: logo.value, height: logo.value }));
  if (compact && menu) setMenu(false);
  const go = (href: string) => {
    setMenu(false);
    onNavigate?.();
    router.push(href as Href);
  };
  const pick = (l: Language) => {
    setMenu(false);
    useAppStore.getState().setLanguage(l);
    rememberSiteLanguage(l);
  };
  return (
    <View style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none" onLayout={(e: LayoutChangeEvent) => setRowWidth(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.island, wide ? styles.islandWide : null, islandStyle]} testID={folded ? 'site-island-compact' : 'site-island'}>
        {/* Frosted glass, like the site's island: the page blurs under it. */}
        <View style={styles.glass} pointerEvents="none">
          <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, styles.glassTint]} />
        </View>
        <Tappable accessibilityRole="link" accessibilityLabel="4PetsGo" onPress={() => openSite(siteHome(lang))} style={styles.brand} testID="island-home">
          <Animated.View style={[styles.logo, logoStyle]}>
            <Image source={require('@/assets/images/logo-mark.png')} style={styles.fill} contentFit="contain" />
          </Animated.View>
          {folded ? null : (
            <Text variant="title" raw numberOfLines={1} style={styles.brandText}>
              4PetsGo
            </Text>
          )}
        </Tappable>
        {wide && !folded ? (
          <View style={styles.links}>
            {SECTIONS.map((s) => (
              <Tappable key={s.anchor} accessibilityRole="link" onPress={() => openSite(`${siteHome(lang)}#${s.anchor}`)} style={styles.link} testID={`island-${s.anchor}`}>
                <Text variant="callout" style={styles.linkText}>
                  {s.label}
                </Text>
              </Tappable>
            ))}
          </View>
        ) : null}
        <View style={styles.right} onLayout={(e: LayoutChangeEvent) => setRightWidth(e.nativeEvent.layout.width)}>
          <Tappable accessibilityRole="button" accessibilityLabel="Langue" onPress={() => setMenu((m) => !m)} style={[styles.globe, menu ? styles.globeOpen : null]} testID="island-lang">
            <Icon name="globe" size={20} color="action" />
            {wide ? (
              <Text variant="label" raw style={styles.code}>
                {lang.toUpperCase()}
              </Text>
            ) : null}
          </Tappable>
          <Tappable accessibilityRole="link" onPress={() => go('/welcome?signin=1')} style={[styles.btn, styles.btnPrimary]} testID="island-signin">
            {wide ? null : <Icon name="user" size={16} color="textInverse" />}
            <Text variant="callout" color="textInverse" style={styles.btnText}>
              Me connecter
            </Text>
          </Tappable>
          {wide ? (
            <Tappable accessibilityRole="link" onPress={() => go('/onboarding/role')} style={[styles.btn, styles.btnLight]} testID="island-signup">
              <Text variant="callout" style={[styles.btnText, styles.btnLightText]}>
                Créer un compte
              </Text>
            </Tappable>
          ) : null}
        </View>
        {menu ? (
          <View style={styles.panel} testID="island-lang-menu">
            {LANGUAGES.map((l) => (
              <Tappable key={l.id} accessibilityRole="menuitem" onPress={() => pick(l.id)} style={styles.panelRow} testID={`island-lang-${l.id}`}>
                <Text variant="body" raw style={l.id === lang ? styles.current : null}>
                  {l.label}
                </Text>
                {l.id === lang ? <Icon name="check" size={18} color="action" /> : null}
              </Tappable>
            ))}
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { position: 'absolute', left: spacing.md, right: spacing.md, alignItems: 'center', zIndex: 50 },
  island: {
    width: '100%',
    maxWidth: layout.siteIslandMaxWidth,
    height: ISLAND_HEIGHT.phone,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingLeft: spacing.sm,
    paddingRight: spacing.xs,
    borderRadius: radius.pill,
    ...shadow.floating,
  },
  glass: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: radius.pill, overflow: 'hidden' },
  glassTint: { backgroundColor: colors.islandGlass },
  islandWide: { height: ISLAND_HEIGHT.wide, gap: spacing.md, paddingLeft: spacing.md, paddingRight: spacing.sm },
  brand: { flexShrink: 1, minWidth: 0, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  logo: { flexShrink: 0, borderRadius: radius.sm, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  brandText: { fontWeight: '800', color: colors.action },
  links: { flex: 1, minWidth: 0, overflow: 'hidden', flexDirection: 'row', justifyContent: 'center', gap: spacing.xxs },
  link: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill },
  linkText: { fontWeight: '600' },
  right: { marginLeft: 'auto', flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  globe: { height: 40, minWidth: 40, paddingHorizontal: spacing.xs, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xxs, borderRadius: radius.pill },
  globeOpen: { backgroundColor: colors.brandSurface },
  code: { color: colors.action },
  btn: { height: 40, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, borderRadius: radius.pill },
  btnPrimary: { backgroundColor: colors.action, ...shadow.action },
  btnLight: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.islandOutline },
  btnText: { fontWeight: '600' },
  btnLightText: { color: colors.action },
  panel: { position: 'absolute', right: spacing.xs, top: '100%', marginTop: spacing.xs, minWidth: 190, padding: spacing.xxs, borderRadius: radius.lg, backgroundColor: colors.surface, ...shadow.floating },
  panelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: radius.md },
  current: { fontWeight: '600', color: colors.action },
}));
