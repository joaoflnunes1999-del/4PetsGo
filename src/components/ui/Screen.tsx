import { router, useNavigation, useScrollToTop } from 'expo-router';
import { ElasticScrollView } from './ElasticScrollView';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { contentMaxWidth } from '@/features/layout/breakpoints';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { colors, gradients, layout, radius, spacing } from '@/theme';

import { Icon } from './Icon';
import { Text } from './Text';
import { Tappable } from './Tappable';
import { useTabBarSpace } from './tabBarSpace';

type Props = {
  children: ReactNode;
  title?: string;
  /** Show a back button in the header (uses router.back()). */
  back?: boolean;
  headerRight?: ReactNode;
  scroll?: boolean;
  /** Sticky content at the bottom (e.g. primary CTA). */
  footer?: ReactNode;
  padded?: boolean;
  /** Respect the top safe area (false inside tab screens that already render a large title). */
  edgeTop?: boolean;
  /**
   * Brand header of the main tabs: large title (and optional subtitle) on a sage band whose bottom edge
   * curves like the cream arc of the welcome screen.
   */
  /** Screen ground (defaults to white). */
  background?: string;
  /** v6: a top → bottom gradient ground (three stops), drawn under the content. */
  backgroundGradient?: readonly [string, string, string];
  hero?: { title: string; subtitle?: string; right?: ReactNode; titleVariant?: 'displayL' | 'displayM' };
  /** Web app on a tablet or computer: a wider column for grids and lists (forms keep a reading width). */
  wide?: boolean;
  /**
   * Pull to refresh (UX review, rule 5): lists that change (requests, missions, wallet, messages…) reload from the
   * server with the platform's own indicator. On the web, the pull gesture does not exist: Realtime and the
   * reload when the page comes back keep them fresh.
   */
  onRefresh?: () => Promise<unknown>;
  /**
   * A forest band behind the top of the content, full width, scrolling with it (Owner home, founder's choice of
   * 16/12/2026): its bottom edge, in content coordinates below the safe area. The band also covers the safe area and
   * the overscroll above.
   */
  band?: number;
  /** The scroll position and how far the page can scroll (the site's island folds as the page goes down). */
  onScrollY?: (y: number, maxY: number) => void;
};

function Hero({ title, subtitle, right, titleVariant = 'displayL', topInset, maxWidth }: NonNullable<Props['hero']> & { topInset: number; maxWidth: number }) {
  return (
    <View style={styles.hero}>
      <View style={[styles.heroInner, { paddingTop: topInset + spacing.md, maxWidth }]}>
        <View style={styles.flex}>
          {subtitle ? (
            <Text variant="callout" style={styles.heroSubtitle}>
              {subtitle}
            </Text>
          ) : null}
          <Text variant={titleVariant} accessibilityRole="header">
            {title}
          </Text>
        </View>
        {right}
      </View>
    </View>
  );
}

export function Screen({ children, title, back, headerRight, scroll = true, footer, padded = true, edgeTop = true, hero, background, backgroundGradient, wide, onRefresh, onScrollY, band }: Props) {
  const [refreshing, setRefreshing] = useState(false);
  const refresh = onRefresh
    ? async () => {
        setRefreshing(true);
        try {
          await onRefresh();
        } finally {
          setRefreshing(false);
        }
      }
    : undefined;
  // Tapping the active tab scrolls back to the top; tapped again at the top, it refreshes (UX review, rule 9,
  // as Instagram). The side menu of the web app sends the same tab press.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const atTop = useRef(true);
  useScrollToTop(scrollRef);
  const navigation = useNavigation();
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  });
  useEffect(() => {
    type Nav = { getState?: () => { type?: string }; getParent?: () => Nav | undefined; addListener?: (e: 'tabPress', cb: () => void) => () => void; isFocused?: () => boolean };
    let tabs: Nav | undefined = navigation as unknown as Nav;
    while (tabs && tabs.getState?.()?.type !== 'tab') tabs = tabs.getParent?.();
    if (!tabs?.addListener) return;
    return tabs.addListener('tabPress', () => {
      const me = navigation as unknown as Nav;
      if (me.isFocused?.() && atTop.current) void refreshRef.current?.();
    });
  }, [navigation]);
  const insets = useSafeAreaInsets();
  // iPhone: 560 pt column as before. Web on a larger window: wider column, header and footer aligned with it.
  const maxWidth = contentMaxWidth(useBreakpoint(), wide);
  const tabSpace = useTabBarSpace();
  const hasHeader = !!title || back || !!headerRight;
  const body = (
    <>
      {band !== undefined ? (
        <LinearGradient colors={gradients.homeBand} style={[styles.band, { top: -BAND_OVERSCROLL, height: BAND_OVERSCROLL + insets.top + band }]} pointerEvents="none" />
      ) : null}
      {hero ? <Hero {...hero} topInset={insets.top} maxWidth={maxWidth} /> : null}
      <View style={[styles.inner, { maxWidth }, padded ? styles.padded : null, band !== undefined ? { paddingTop: insets.top } : null]}>{children}</View>
    </>
  );
  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: edgeTop && !hero && band === undefined ? insets.top : 0 }, background ? { backgroundColor: background } : null]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {backgroundGradient ? (
        <LinearGradient colors={backgroundGradient} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      ) : null}
      {hasHeader ? (
        <View style={[styles.header, { maxWidth: maxWidth + 2 * spacing.sm }]}>
          <View style={styles.headerSide}>
            {back ? (
              <Tappable
                accessibilityRole="button"
                accessibilityLabel="Retour"
                hitSlop={layout.hitSlop}
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
                style={styles.backButton}>
                <Icon name="chevron-left" size={24} />
              </Tappable>
            ) : null}
          </View>
          <Text variant="title" numberOfLines={1} style={styles.headerTitle}>
            {title}
          </Text>
          <View style={[styles.headerSide, styles.headerRight]}>{headerRight}</View>
        </View>
      ) : null}
      {scroll ? (
        <ElasticScrollView
          scrollRef={scrollRef}
          onPull={refresh}
          onScroll={(e) => {
            const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
            atTop.current = contentOffset.y <= 4;
            onScrollY?.(contentOffset.y, contentSize.height - layoutMeasurement.height);
          }}
          scrollEventThrottle={64}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: footer ? spacing.xl : Math.max(insets.bottom + spacing.xxl, tabSpace + spacing.md) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primary]} /> : undefined}>
          {body}
        </ElasticScrollView>
      ) : (
        <View style={styles.flex}>{body}</View>
      )}
      {footer ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg, tabSpace) }]}>
          <View style={[styles.footerInner, { maxWidth }]}>{footer}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** The band reaches this far above the content, so pulling the page down never shows the ground above it. */
const BAND_OVERSCROLL = 1200;

const styles = StyleSheet.create({
  band: { position: 'absolute', left: 0, right: 0, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl },
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    width: '100%',
    alignSelf: 'center',
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.sm,
  },
  headerSide: { minWidth: 72, flexDirection: 'row', alignItems: 'center' },
  headerRight: { justifyContent: 'flex-end', paddingRight: spacing.sm },
  headerTitle: { flex: 1, textAlign: 'center' },
  backButton: { padding: spacing.sm },
  // iOS large title on the white canvas (Instagram / Uber): no coloured band.
  hero: { backgroundColor: colors.background, marginBottom: spacing.sm },
  heroInner: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.sm,
  },
  heroSubtitle: { color: colors.textMuted },
  scrollContent: { flexGrow: 1 },
  inner: { flex: 1, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  padded: { paddingHorizontal: layout.screenPadding, gap: layout.sectionGap },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  footerInner: { width: '100%', alignSelf: 'center', gap: spacing.sm },
});
