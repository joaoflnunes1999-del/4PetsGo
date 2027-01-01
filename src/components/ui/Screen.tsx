import { router, useNavigation, useScrollToTop } from 'expo-router';
import { ElasticScrollView } from './ElasticScrollView';
import { RevealProvider, useRevealRegistry } from './RevealTarget';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { contentMaxWidth } from '@/features/layout/breakpoints';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { colors, layout, spacing, themedStyles } from '@/theme';

import { Greeting } from './Greeting';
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
  /** Screen ground (defaults to the app background). Inside the tabs the screen is see-through: the tab sky shows. */
  background?: string;
  hero?: { title: string; /** A greeting: the title, then the Solar hand. */ greeting?: boolean; subtitle?: string; right?: ReactNode; /** Above the title, e.g. the home logo. */ top?: ReactNode; titleVariant?: 'displayL' | 'displayM' };
  /** Web app on a tablet or computer: a wider column for grids and lists (forms keep a reading width). */
  wide?: boolean;
  /**
   * Pull to refresh (UX review, rule 5): lists that change (requests, missions, wallet, messages…) reload from the
   * server with the platform's own indicator. On the web, the pull gesture does not exist: Realtime and the
   * reload when the page comes back keep them fresh.
   */
  onRefresh?: () => Promise<unknown>;
  /** The scroll position and how far the page can scroll (the site's island folds as the page goes down). */
  onScrollY?: (y: number, maxY: number) => void;
};

function Hero({ title, greeting, subtitle, right, top, titleVariant = 'displayL', topInset, maxWidth, onGradient }: NonNullable<Props['hero']> & { topInset: number; maxWidth: number; onGradient: boolean }) {
  const heading = (
    <View style={styles.flex}>
      {subtitle ? (
        <Text variant="callout" style={styles.heroSubtitle}>
          {subtitle}
        </Text>
      ) : null}
      {greeting ? (
        <Greeting variant={titleVariant}>{title}</Greeting>
      ) : (
        <Text variant={titleVariant} accessibilityRole="header">
          {title}
        </Text>
      )}
    </View>
  );
  return (
    // Inside the tabs the hero is see-through, so the tab sky runs behind it.
    <View style={[styles.hero, onGradient && styles.heroClear]}>
      {top ? (
        // A top row (the home logo, then the actions on the right, like the Owner's home), the title under it.
        <View style={[styles.heroStack, { paddingTop: topInset + spacing.sm, maxWidth }]}>
          <View style={styles.heroTopRow}>
            <View style={styles.flex}>{top}</View>
            {right}
          </View>
          {heading}
        </View>
      ) : (
        <View style={[styles.heroInner, { paddingTop: topInset + spacing.md, maxWidth }]}>
          {heading}
          {right}
        </View>
      )}
    </View>
  );
}

export function Screen({ children, title, back, headerRight, scroll = true, footer, padded = true, edgeTop = true, hero, background, wide, onRefresh, onScrollY }: Props) {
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
  // A footer button can point to a field of the page ("go to what is missing", `Button` `missing`).
  const reveal = useRevealRegistry(scrollRef);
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
  // A tab screen lets the sky of the tabs show through (`TabSky`, founder's request of 16/12/2026).
  const inTabs = tabSpace > 0;
  const hasHeader = !!title || back || !!headerRight;
  const body = (
    <>
      {hero ? <Hero {...hero} topInset={insets.top} maxWidth={maxWidth} onGradient={inTabs} /> : null}
      <View style={[styles.inner, { maxWidth }, padded ? styles.padded : null]}>{children}</View>
    </>
  );
  return (
    <RevealProvider registry={reveal}>
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: edgeTop && !hero ? insets.top : 0 }, inTabs ? styles.clear : background ? { backgroundColor: background } : null]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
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
    </RevealProvider>
  );
}

const styles = themedStyles(() => ({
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
  heroClear: { backgroundColor: 'transparent' },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  clear: { backgroundColor: 'transparent' },
  heroStack: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.sm,
  },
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
}));
