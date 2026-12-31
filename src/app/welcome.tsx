import * as AppleAuthentication from 'expo-apple-authentication';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePrefetchRoutes } from '@/lib/usePrefetchRoutes';
import { useSignIn } from '@/components/auth/useSignIn';
import {
  ARRIVE_MS,
  BRAND_LOGO_RATIO,
  LOGO_TILE,
  SITE_LOGO_TILE,
  SITE_HOLD_MS,
  SITE_SETTLE_MS,
  SITE_TO_CENTRE_MS,
  brandLogo,
  welcomeLogoWidth,
} from '@/components/intro/brandLogo';
import { centrePose, mixPose, parseSiteTile, REST, sitePose, type Box, type Pose } from '@/features/motion/logoHandoff';
import { APPEAR_FROM_SCALE } from '@/features/motion/appear';
import { step as window } from '@/components/intro/timeline';
import { LanguagePill } from '@/components/onboarding/LanguagePill';
import { ThemePill } from '@/components/system/ThemeChoice';
import { AnimatedIcon, Button, Icon, Input, Tappable, Text } from '@/components/ui';
import { isSupabaseConfigured, useAuthProviders, useSignedInProfile } from '@/lib/supabase';
import { isAdminSession, landingWithoutProfile, syncAccount } from '@/store/accountSync';
import { takeReturnTo } from '@/components/navigation/DeepLinkGate';
import { ADMIN_ROUTE } from '@/lib/admin';
import { useAppStore } from '@/store/useAppStore';
import { colors, fontFamily, gradients, layout, radius, spacing, themeMode, themedStyles } from '@/theme';
import { Captcha } from '@/components/auth/Captcha';
import { sessionEndNotice } from '@/features/account/accountGone';

const ENTRANCE_MS = 1100;
/** After a hand-off the sheet and its buttons are all in place in 0.6 s (sheet complete at 0.36 s). */
const HANDOFF_ENTRANCE_MS = 700;
const STREET = require('@/assets/images/welcome/street.jpg');
/** Rounded top of the sign-in sheet (approved mock-up of 30/12/2026). */
const SHEET_RADIUS = 34;

/** Fade and rise of one element during the entrance (0 → 1 between `from` and `to`). */
function useRise(enter: SharedValue<number>, from: number, to: number, distance = 18) {
  return useAnimatedStyle(() => {
    const p = window(enter.value, from, to);
    return { opacity: p, transform: [{ translateY: (1 - p) * distance }] };
  });
}

/**
 * Entry screen (approved mock-up of 30/12/2026): the street photo with the logo T3 and the tagline on top, then the
 * « Me connecter » sheet: Apple (iPhone), Google, e-mail, « Pas encore de compte ? » and « Créer un compte » (light
 * terracotta glass); the e-mail step ends on the one terracotta « Se connecter ». Coming from 4petsgo.com
 * (`from=site`), the logo starts where the site's header showed it, glides to the centre, then settles here; from the
 * showcase pages (`from=intro`), it starts at the centre.
 */
export default function Welcome() {
  usePrefetchRoutes(['role']);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [size, setSize] = useState({ width, height });
  // Computers and short landscape windows: the photo fills the screen and the sheet floats on the right.
  const wide = size.width >= 900 || (size.width >= 700 && size.height < 640);
  const logoWidth = welcomeLogoWidth(size.width, size.height, insets.top);
  const logoHeight = logoWidth * BRAND_LOGO_RATIO;
  const params = useLocalSearchParams<{ from?: string; tile?: string; signin?: string; provider?: string; ended?: string }>();
  // The account was deleted, or its session ended, on another device: said once here (accountSync.endSession).
  const endedNotice = sessionEndNotice(params.ended);
  const from = params.from === 'site' || params.from === 'intro' ? params.from : undefined;
  const s = useSignIn('choices');
  // "Me connecter" from anywhere (website, role choice, callback) opens this page on its sign-in choices (Google,
  // e-mail), even when it was already open on another step (founder's request, 02/12/2026).
  const openedChoices = useRef(false);
  const goTo = s.go;
  useEffect(() => {
    if (params.signin !== '1' || openedChoices.current) return;
    openedChoices.current = true;
    goTo('choices');
  }, [params.signin, goTo]);
  const providers = useAuthProviders();
  const showGoogle = !isSupabaseConfigured || providers.google;
  // Already signed in (Google or Apple), e.g. back on this page after a reload: the account is loaded, then the
  // member goes to their tabs, or straight to "Owner or Pet Sitter?" when there is no 4PetsGo profile yet.
  const social = useSignedInProfile();
  useEffect(() => {
    // "Me connecter" (welcome?signin=1) always shows the sign-in choices, even with a Google session and no profile.
    if (!social || params.signin === '1') return;
    let alive = true;
    isAdminSession().then(async (admin) => {
      if (admin) {
        if (alive) router.replace(ADMIN_ROUTE as Href);
        return;
      }
      await syncAccount();
      const next = useAppStore.getState().role ? (takeReturnTo() ?? '/') : landingWithoutProfile();
      if (alive) router.replace(next as Href);
    });
    return () => {
      alive = false;
    };
  }, [social, params.signin]);
  // "Continuer avec Google" from the 4petsgo.com website (welcome?provider=google): Google opens right away.
  const autoGoogle = useRef(false);
  useEffect(() => {
    if (params.provider !== 'google' || !providers.known || !providers.google || social || autoGoogle.current) return;
    autoGoogle.current = true;
    void s.google();
  }, [params.provider, providers.known, providers.google, social, s]);
  const [showPassword, setShowPassword] = useState(false);
  const ios = Platform.OS === 'ios';
  const night = themeMode() === 'dark';
  // On the web, focusing a field scrolls the page out of place: only open the keyboard by itself on phones.
  const autoFocus = Platform.OS !== 'web';

  // Where the logo rests, measured in the window: the hand-off starts from the site's corner or the screen's centre.
  const slotRef = useRef<ComponentRef<typeof View>>(null);
  const [slot, setSlot] = useState<Box>();
  const measureSlot = () =>
    slotRef.current?.measureInWindow((x, y, w, h) => {
      if (w > 0) setSlot({ x, y, w, h });
    });
  const reduced = useReducedMotion();
  const handoff = !!from && !reduced;
  const ready = !handoff || !!slot;
  const screen = { w: size.width, h: size.height };
  const start: Pose = !slot || !from ? REST : from === 'site' ? sitePose(slot, parseSiteTile(params.tile, SITE_LOGO_TILE), LOGO_TILE) : centrePose(slot, screen);
  const middle: Pose = slot ? centrePose(slot, screen) : REST;
  // 0 → 1: from the start to the centre (the site only); 1 → 2: from the centre to the logo's place.
  const route = useSharedValue(handoff ? (from === 'site' ? 0 : 1) : 2);
  // The poses go to the UI thread as shared values, set before the glide starts.
  const startPose = useSharedValue<Pose>(REST);
  const middlePose = useSharedValue<Pose>(REST);
  const enter = useSharedValue(0);
  useEffect(() => {
    if (!ready) return;
    startPose.value = start;
    middlePose.value = middle;
    if (reduced) {
      // Reduced motion: no glide, a short fade (motion rule 10).
      route.value = 2;
      enter.value = withTiming(1, { duration: 200 });
      return;
    }
    const ease = Easing.inOut(Easing.cubic);
    // The sign-in sheet rises with the logo, never after it: no empty space where it opens (founder's report, 31/12/2026).
    if (handoff && from === 'site') {
      // The address can reach the page after its first render: the glide always starts from its own start.
      // The logo glides to the centre, rests a moment, then settles in its place (founder's choice, 31/12/2026: as before).
      route.value = withSequence(
        withTiming(0, { duration: 0 }),
        withDelay(120, withTiming(1, { duration: SITE_TO_CENTRE_MS, easing: ease })),
        withDelay(SITE_HOLD_MS, withTiming(2, { duration: SITE_SETTLE_MS, easing: ease })),
      );
    } else if (handoff) {
      route.value = withSequence(withTiming(1, { duration: 0 }), withDelay(120, withTiming(2, { duration: ARRIVE_MS, easing: ease })));
    }
    enter.value = withTiming(1, { duration: handoff ? HANDOFF_ENTRANCE_MS : ENTRANCE_MS, easing: Easing.out(Easing.cubic) });
    // Run when the logo's place is first known (or the motion setting changes), never on every layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, reduced, handoff, from]);
  const logo = useAnimatedStyle(() => {
    const r = route.value;
    // From the site: its corner to the centre (route 0 → 1), then the centre to its place (1 → 2); from the showcase, 1 → 2.
    const pose = r <= 1 ? mixPose(startPose.value, middlePose.value, r) : mixPose(middlePose.value, REST, r - 1);
    // Without a hand-off the logo appears like everything else: from 0.96 and transparent (motion rule 1).
    const p = handoff ? 1 : window(enter.value, 0, 0.4);
    return {
      opacity: ready ? p : 0,
      transform: [{ translateX: pose.x }, { translateY: pose.y }, { scale: pose.scale * (APPEAR_FROM_SCALE + (1 - APPEAR_FROM_SCALE) * p) }],
    };
  });
  const tagline = useRise(enter, 0.15, 0.55);
  const sheet = useAnimatedStyle(() => {
    // From the site or the showcase the sheet is there from the first frame and only rises: the place where it opens is
    // never empty (founder's report, 31/12/2026). Otherwise it fades in and rises like everything else.
    const p = handoff ? window(enter.value, 0, 0.5) : window(enter.value, 0.1, 0.6);
    return { opacity: handoff ? 1 : p, transform: [{ translateY: (1 - p) * 60 }] };
  });
  const first = useRise(enter, 0.35, 0.75, 16);
  const second = useRise(enter, 0.45, 0.85, 16);
  const third = useRise(enter, 0.55, 0.95, 16);
  const fourth = useRise(enter, 0.65, 1, 16);

  // Each sign-in step fades in when it replaces the previous one.
  const swap = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    swap.value = 0;
    swap.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) });
  }, [s.step, reduced, swap]);
  const swapStyle = useAnimatedStyle(() => ({ opacity: swap.value, transform: [{ translateY: (1 - swap.value) * 12 }] }));

  const [sheet0, setSheetHeight] = useState({ width: 0, height: 0 });
  const sheetHeight = sheet0.width === size.width ? sheet0.height : 0;
  // The photo fills what the sheet leaves, and runs under its rounded top.
  const photoHeight = wide ? size.height : Math.max(size.height - sheetHeight + SHEET_RADIUS, size.height * 0.4);
  const showTagline = size.height >= 560;

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={ios ? 'padding' : undefined}
      onLayout={(e) => {
        setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height });
        measureSlot();
      }}>
      <StatusBar style={night ? 'light' : 'dark'} />
      {/* Shown once the sheet is measured (the first layout pass): never drawn at a wrong height, then resized. */}
      <View style={[styles.photo, { height: photoHeight, opacity: wide || sheetHeight > 0 ? 1 : 0 }]} pointerEvents="none">
        <Image source={STREET} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={wide ? 'center' : 'top center'} accessibilityIgnoresInvertColors />
        <View style={[StyleSheet.absoluteFill, styles.shade]} />
        <LinearGradient colors={gradients.welcomeVeil} locations={gradients.welcomeVeilStops} style={StyleSheet.absoluteFill} />
      </View>
      {/* Language and theme right away, before any account (founder's request, 01/12/2026). */}
      <View style={[styles.language, { top: insets.top + spacing.sm }]}>
        {/* The showcase pages again, any time (founder's request, 06/12/2026). */}
        <Tappable
          accessibilityRole="button"
          accessibilityLabel="Découvrir 4PetsGo"
          onPress={() => router.push('/intro?from=welcome' as Href)}
          style={styles.info}
          testID="welcome-discover">
          <Icon name="info" size={20} color="brand" />
        </Tappable>
        <ThemePill />
        <LanguagePill />
      </View>
      {from === 'intro' ? <DiscoverHint top={insets.top + spacing.sm + 46} /> : null}
      <View style={wide ? styles.wideRow : styles.column}>
        <View style={[styles.top, { paddingTop: insets.top + spacing.xxl }, wide ? styles.topWide : null]}>
          <View ref={slotRef} onLayout={measureSlot} collapsable={false}>
            <Animated.View style={logo}>
              <Image source={brandLogo()} style={{ width: logoWidth, height: logoHeight }} contentFit="contain" accessibilityRole="header" accessibilityLabel="4PetsGo" />
            </Animated.View>
          </View>
          {showTagline ? (
            <Animated.View style={tagline}>
              <Text style={styles.tagline} raw>
                Your Pet, their care, one place!
              </Text>
            </Animated.View>
          ) : null}
        </View>

        <Animated.View
          style={[styles.sheet, wide ? styles.sheetWide : { paddingBottom: Math.max(insets.bottom, spacing.lg) }, sheet]}
          // The first height is kept: the photo never jumps when the sheet changes afterwards (founder's report, 31/12/2026).
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            setSheetHeight((kept) => (kept.width === size.width && kept.height > 0 ? kept : { width: size.width, height: h }));
          }}>
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetContent} style={{ maxHeight: size.height - insets.top - (wide ? spacing.xxl * 2 : 140) }}>
            <Animated.View style={[styles.actions, swapStyle]}>
              {s.step !== 'choices' ? (
                <Tappable
                  accessibilityRole="button"
                  accessibilityLabel="Retour"
                  onPress={() => s.go(s.step === 'email' ? 'choices' : 'email')}
                  style={styles.back}
                  testID="welcome-back">
                  <Icon name="chevron-left" size={18} color="textMuted" />
                  <Text variant="label" color="textMuted">
                    {s.step === 'email' ? 'Autres options' : 'Retour à la connexion'}
                  </Text>
                </Tappable>
              ) : null}
              {s.step === 'choices' || s.step === 'email' ? (
                <Text variant="displayM" color="brandText" accessibilityRole="header">
                  Me connecter
                </Text>
              ) : null}
              {s.step === 'choices' ? (
                <>
                  {ios ? (
                    <Animated.View style={first}>
                      <AppleAuthentication.AppleAuthenticationButton
                        buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                        buttonStyle={night ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                        cornerRadius={radius.pill}
                        style={styles.apple}
                        onPress={s.apple}
                      />
                    </Animated.View>
                  ) : null}
                  {/* Google only once it is switched on in the Supabase project (never a provider error page). */}
                  {showGoogle ? (
                    <Animated.View style={ios ? second : first}>
                      <Button label="Continuer avec Google" icon="google" variant="outline" loading={s.busy === 'google'} onPress={s.google} style={styles.pill} testID="welcome-google" />
                    </Animated.View>
                  ) : null}
                  <Animated.View style={ios ? third : second}>
                    <Button label="Continuer avec un e-mail" icon="mail" variant="secondary" onPress={() => s.go('email')} style={styles.pill} testID="welcome-email" />
                  </Animated.View>
                  <Animated.View style={[ios ? fourth : third, styles.or]}>
                    <View style={styles.rule} />
                    <Text variant="caption" color="textMuted">
                      Pas encore de compte ?
                    </Text>
                    <View style={styles.rule} />
                  </Animated.View>
                  <Animated.View style={fourth}>
                    <Button label="Créer un compte" variant="soft" onPress={() => router.push('/onboarding/role')} style={styles.pill} testID="welcome-start" />
                  </Animated.View>
                </>
              ) : s.step === 'email' ? (
                <>
                  <Input
                    label="Adresse e-mail"
                    value={s.email}
                    onChangeText={s.setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    autoFocus={autoFocus}
                    placeholder="vous@exemple.fr"
                    testID="signin-email"
                  />
                  <Input
                    label="Mot de passe"
                    value={s.password}
                    onChangeText={s.setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoComplete="current-password"
                    placeholder="Votre mot de passe"
                    onSubmitEditing={() => s.canSignIn && s.signIn()}
                    // A refused sign-in (« Mot de passe incorrect ») shakes the password field (motion rule 2).
                    shake={s.error}
                    trailing={
                      <Tappable
                        accessibilityRole="button"
                        accessibilityLabel={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                        onPress={() => setShowPassword(!showPassword)}>
                        <AnimatedIcon name={showPassword ? 'eye-off' : 'eye'} size={20} color="textMuted" />
                      </Tappable>
                    }
                    testID="signin-password"
                  />
                  <Tappable accessibilityRole="button" onPress={() => s.go('forgot')} style={styles.forgot} testID="signin-forgot">
                    <Text variant="label" color="actionText">
                      Mot de passe oublié ?
                    </Text>
                  </Tappable>
                  <Captcha />
                  <Button label="Se connecter" disabled={!s.canSignIn} loading={s.busy === 'email'} onPress={s.signIn} style={styles.pill} testID="signin-submit" />
                  {s.unconfirmed ? (
                    <Button label="Renvoyer l’e-mail de confirmation" variant="ghost" loading={s.busy === 'resend'} onPress={s.resend} testID="signin-resend" />
                  ) : null}
                </>
              ) : s.step === 'forgot' ? (
                <>
                  <Text variant="callout">Indiquez votre e-mail : nous vous envoyons un lien pour choisir un nouveau mot de passe.</Text>
                  <Input
                    label="Adresse e-mail"
                    value={s.email}
                    onChangeText={s.setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    placeholder="vous@exemple.fr"
                    testID="forgot-email"
                  />
                  <Captcha />
                  <Button label="Recevoir le lien" disabled={!s.emailValid} loading={s.busy === 'forgot'} onPress={s.forgot} style={styles.pill} testID="forgot-send" />
                </>
              ) : (
                <>
                  <View style={styles.sent}>
                    <Icon name="mail" size={28} color="primary" />
                  </View>
                  <Text variant="callout" align="center" testID="forgot-sent">
                    Si un compte existe pour <Text variant="bodyStrong" raw>{s.email.trim()}</Text>, un e-mail vient de lui être envoyé. Ouvrez le lien pour choisir un nouveau mot de passe.
                  </Text>
                  <Button label="Retour à la connexion" variant="secondary" onPress={() => s.go('email')} style={styles.pill} />
                </>
              )}
              {endedNotice && !s.error ? (
                <Text variant="caption" color="danger" align="center" testID="session-ended">
                  {endedNotice}
                </Text>
              ) : null}
              {s.info ? (
                <Text variant="caption" color="success" align="center" testID="signin-info">
                  {s.info}
                </Text>
              ) : null}
              {s.error ? (
                <Text variant="caption" color="danger" align="center" testID="signin-error">
                  {s.error}
                </Text>
              ) : null}
            </Animated.View>
          </ScrollView>
        </Animated.View>
      </View>
    </KeyboardAvoidingView>
  );
}

/** Right after the showcase pages: where to find them again (« Découvrir 4PetsGo » under the « i »), for 5 s. */
function DiscoverHint({ top }: { top: number }) {
  const shown = useSharedValue(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    shown.set(withSequence(withDelay(1200, withTiming(1, { duration: reduced ? 0 : 300 })), withDelay(5000, withTiming(0, { duration: reduced ? 0 : 400 }))));
  }, [shown, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateY: (1 - shown.value) * -6 }] }));
  return (
    <Animated.View style={[styles.hint, { top }, style]} pointerEvents="none" testID="welcome-discover-hint">
      <View style={styles.hintArrow} />
      <Text variant="caption" color="textInverse" style={styles.hintText}>
        Découvrir 4PetsGo
      </Text>
    </Animated.View>
  );
}

const styles = themedStyles(() => ({
  root: { flex: 1, backgroundColor: colors.background },
  photo: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  shade: { backgroundColor: colors.welcomeShade },
  language: { position: 'absolute', right: layout.screenPadding, zIndex: 3, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hint: { position: 'absolute', right: layout.screenPadding + 40, zIndex: 3, backgroundColor: colors.forest, borderRadius: radius.md, paddingHorizontal: spacing.sm + 2, paddingVertical: spacing.xs + 2 },
  hintArrow: { position: 'absolute', top: -5, right: 14, width: 10, height: 10, backgroundColor: colors.forest, transform: [{ rotate: '45deg' }] },
  hintText: { fontWeight: '700' },
  info: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  column: { flex: 1 },
  wideRow: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xxxl, gap: spacing.xxxl },
  top: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingHorizontal: layout.screenPadding, paddingBottom: spacing.xl },
  topWide: { paddingTop: 0, paddingBottom: 0 },
  tagline: { fontFamily: fontFamily.system, fontSize: 18, lineHeight: 24, fontWeight: '700', color: colors.text, textAlign: 'center' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    zIndex: 1,
  },
  sheetWide: { width: 440, borderRadius: SHEET_RADIUS, paddingBottom: spacing.sm, boxShadow: '0 18px 48px rgba(0, 0, 0, 0.18)' },
  sheetContent: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: spacing.sm },
  actions: { gap: spacing.md },
  pill: { borderRadius: radius.pill },
  apple: { height: 52, width: '100%' },
  or: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  forgot: { alignSelf: 'flex-end', paddingVertical: spacing.xxs },
  sent: { alignSelf: 'center', width: 56, height: 56, borderRadius: radius.pill, backgroundColor: colors.brandSurface, alignItems: 'center', justifyContent: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, alignSelf: 'flex-start', paddingVertical: spacing.xxs },
}));
