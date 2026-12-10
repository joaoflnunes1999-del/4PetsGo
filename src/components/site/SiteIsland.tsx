import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Tappable, Text } from '@/components/ui';
import { LANGUAGES, useLanguage } from '@/i18n';
import type { Language } from '@/i18n/translate';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useAppStore } from '@/store/useAppStore';
import { colors, layout, radius, shadow, spacing } from '@/theme';

/** The site's sections, as in its menu (site-src/index.template.html). */
const SECTIONS = [
  { label: 'Services', anchor: 'services' },
  { label: 'Confiance', anchor: 'confiance' },
  { label: 'Comment ça marche', anchor: 'comment' },
  { label: 'Pet Sitter', anchor: 'pet-sitters' },
  { label: 'Questions', anchor: 'faq' },
] as const;

export const ISLAND_HEIGHT = { wide: 64, phone: 56 } as const;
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
export function SiteIsland({ onNavigate }: { onNavigate?: () => void }) {
  const insets = useSafeAreaInsets();
  const wide = useBreakpoint() !== 'phone';
  const lang = useLanguage();
  const [menu, setMenu] = useState(false);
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
    <View style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
      <View style={[styles.island, wide ? styles.islandWide : null]} testID="site-island">
        {/* Frosted glass, like the site's island: the page blurs under it. */}
        <View style={styles.glass} pointerEvents="none">
          <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, styles.glassTint]} />
        </View>
        <Tappable accessibilityRole="link" accessibilityLabel="4PetsGo" onPress={() => openSite(siteHome(lang))} style={styles.brand} testID="island-home">
          <Image source={require('@/assets/images/logo-mark.png')} style={wide ? styles.logoWide : styles.logo} contentFit="contain" />
          <Text variant="title" raw style={styles.brandText}>
            4PetsGo
          </Text>
        </Tappable>
        {wide ? (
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
        <View style={styles.right}>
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
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  logo: { width: 34, height: 34, borderRadius: 9 },
  logoWide: { width: 38, height: 38, borderRadius: 10 },
  brandText: { fontWeight: '800', color: colors.action },
  links: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: spacing.xxs },
  link: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill },
  linkText: { fontWeight: '600' },
  right: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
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
});
