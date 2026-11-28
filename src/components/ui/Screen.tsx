import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, layout, spacing } from '@/theme';

import { Icon } from './Icon';
import { Text } from './Text';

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
  hero?: { title: string; subtitle?: string; right?: ReactNode };
};

/** Depth of the hero's bottom curve. */
const HERO_CURVE = 28;

function Hero({ title, subtitle, right, topInset }: NonNullable<Props['hero']> & { topInset: number }) {
  const { width } = useWindowDimensions();
  const arc = width * 2.4;
  return (
    <View style={styles.hero}>
      <View style={[styles.heroInner, { paddingTop: topInset + spacing.lg }]}>
        <View style={styles.flex}>
          <Text variant="displayL" accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text variant="callout" style={styles.heroSubtitle}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right}
      </View>
      <View style={styles.heroCurve}>
        <View style={[styles.heroArc, { width: arc, height: arc, borderRadius: arc / 2, left: (width - arc) / 2 }]} />
      </View>
    </View>
  );
}

export function Screen({ children, title, back, headerRight, scroll = true, footer, padded = true, edgeTop = true, hero }: Props) {
  const insets = useSafeAreaInsets();
  const hasHeader = !!title || back || !!headerRight;
  const body = (
    <>
      {hero ? <Hero {...hero} topInset={insets.top} /> : null}
      <View style={[styles.inner, padded ? styles.padded : null]}>{children}</View>
    </>
  );
  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: edgeTop && !hero ? insets.top : 0 }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {hasHeader ? (
        <View style={styles.header}>
          <View style={styles.headerSide}>
            {back ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Retour"
                hitSlop={layout.hitSlop}
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
                style={styles.backButton}>
                <Icon name="chevron-left" size={24} />
              </Pressable>
            ) : null}
          </View>
          <Text variant="title" numberOfLines={1} style={styles.headerTitle}>
            {title}
          </Text>
          <View style={[styles.headerSide, styles.headerRight]}>{headerRight}</View>
        </View>
      ) : null}
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: footer ? spacing.xl : insets.bottom + spacing.xxl }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {body}
        </ScrollView>
      ) : (
        <View style={styles.flex}>{body}</View>
      )}
      {footer ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>{footer}</View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.sm,
  },
  headerSide: { width: 72, flexDirection: 'row', alignItems: 'center' },
  headerRight: { justifyContent: 'flex-end', paddingRight: spacing.sm },
  headerTitle: { flex: 1, textAlign: 'center' },
  backButton: { padding: spacing.sm },
  hero: { backgroundColor: colors.welcomeBackground, marginBottom: spacing.sm },
  heroInner: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.md,
  },
  heroSubtitle: { color: colors.wordmark },
  heroCurve: { height: HERO_CURVE, overflow: 'hidden' },
  heroArc: { position: 'absolute', top: 0, backgroundColor: colors.background },
  scrollContent: { flexGrow: 1 },
  inner: { flex: 1, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  padded: { paddingHorizontal: layout.screenPadding, gap: layout.sectionGap },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
});
