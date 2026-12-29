import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FetchPlayground } from '@/components/auth/FetchPlayground';
import { HomeLogo } from '@/components/home/HomeLogo';
import { BRAND_LOGO_RATIO, brandLogo } from '@/components/intro/brandLogo';
import { Icon, Text, type IconName } from '@/components/ui';
import { colors, gradients, layout, radius, shadow, spacing, themedStyles } from '@/theme';

/**
 * Account screens outside the sign-up steps (check your inbox, confirmation, new password): logo ground + white card.
 * `game`: the sign-in waiting screen (« Connexion en cours… »), with the house-and-« 4PetsGo » logo side by side and the
 * ball-and-dog game on the green around the card (founder's decision of 29/12/2026).
 */
export function AuthFrame({ icon, title, children, testID, game }: { icon: IconName; title: string; children: ReactNode; testID?: string; game?: boolean }) {
  const insets = useSafeAreaInsets();
  const card = (
    <View style={styles.card} testID={testID}>
      <View style={styles.badge}>
        <Icon name={icon} size={26} color="primary" />
      </View>
      <Text variant="displayS" align="center" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
  if (game) {
    return (
      <View style={styles.root}>
        <StatusBar style="dark" />
        <LinearGradient colors={gradients.logoGround} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <FetchPlayground bottomInset={insets.bottom} />
        <View pointerEvents="box-none" style={[styles.content, { paddingTop: insets.top + spacing.xxl }]}>
          <HomeLogo height={48} testID="auth-logo" />
          {card}
          <Text variant="caption" align="center" style={styles.hint} pointerEvents="none">
            Touchez un espace vide pour lancer la balle
          </Text>
        </View>
      </View>
    );
  }
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="dark" />
      <LinearGradient colors={gradients.logoGround} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xxl, paddingBottom: Math.max(insets.bottom, spacing.xl) }]}
        keyboardShouldPersistTaps="handled">
        <Image source={brandLogo()} style={styles.logo} contentFit="contain" accessibilityLabel="4PetsGo" />
        {card}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const LOGO_W = 120;
const styles = themedStyles(() => ({
  root: { flex: 1, backgroundColor: gradients.logoGround[2] },
  content: { flexGrow: 1, alignItems: 'center', gap: spacing.xl, paddingHorizontal: layout.screenPadding },
  logo: { width: LOGO_W, height: LOGO_W * BRAND_LOGO_RATIO },
  card: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.md,
    ...shadow.floating,
  },
  hint: { color: colors.brandText },
  badge: { alignSelf: 'center', width: 56, height: 56, borderRadius: radius.pill, backgroundColor: colors.brandSurface, alignItems: 'center', justifyContent: 'center' },
}));
