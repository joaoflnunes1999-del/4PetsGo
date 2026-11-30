import * as AppleAuthentication from 'expo-apple-authentication';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSignIn } from '@/components/auth/useSignIn';
import { HappyPets } from '@/components/intro/HappyPets';
import { step as window } from '@/components/intro/timeline';
import { ActionSheet, Button, Icon, Input, Tappable, Text } from '@/components/ui';
import { LANGUAGES, useLanguage } from '@/i18n';
import { useAppStore } from '@/store/useAppStore';
import { colors, fontFamily, layout, radius, spacing } from '@/theme';

const LOGO_RATIO = 711 / 800;
const ENTRANCE_MS = 1400;

/** Fade and rise of one element during the entrance (0 → 1 between `from` and `to`). */
function useRise(enter: SharedValue<number>, from: number, to: number, distance = 18) {
  return useAnimatedStyle(() => {
    const p = window(enter.value, from, to);
    return { opacity: p, transform: [{ translateY: (1 - p) * distance }] };
  });
}

/**
 * Entry screen (founder's mock-up of 27/11/2026, animated and with quick sign-in on 01/12/2026): the logo,
 * the tagline and the cream arc come in one after the other; on the arc, "Continuer avec Apple" (iPhone) and
 * "Continuer avec un e-mail", whose e-mail and 6-digit code are typed right here, then "Créer un compte".
 */
export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [size, setSize] = useState({ width: Math.min(width, layout.maxContentWidth + 40), height });
  const w = Math.min(size.width, layout.maxContentWidth + 40);
  // On short screens the logo shrinks so the accent strokes never touch the top edge.
  const logoWidth = Math.min(w * 0.62, (size.height - insets.top) * 0.27);
  const arc = w * 1.9;
  const [arcAreaHeight, setArcAreaHeight] = useState(0);
  const s = useSignIn();
  const language = useLanguage();
  const [languageOpen, setLanguageOpen] = useState(false);
  const ios = Platform.OS === 'ios';
  // On the web, focusing a field scrolls the clipped arc out of place: only open the keyboard by itself on phones.
  const autoFocus = Platform.OS !== 'web';

  // Entrance: logo (with a small overshoot), tagline, arc rising from below, then the buttons one by one.
  const enter = useSharedValue(0);
  const hop = useSharedValue(1);
  const reduced = useReducedMotion();
  useEffect(() => {
    enter.value = reduced ? 1 : withTiming(1, { duration: ENTRANCE_MS, easing: Easing.out(Easing.cubic) });
    if (!reduced) {
      hop.value = 0;
      hop.value = withDelay(ENTRANCE_MS, withRepeat(withTiming(1, { duration: 3800, easing: Easing.linear }), -1, false));
    }
  }, [enter, hop, reduced]);
  const logo = useAnimatedStyle(() => {
    const p = window(enter.value, 0, 0.45);
    // After the entrance, a happy hop every few seconds: crouch, jump, land with a squash, then a little wag.
    const h = hop.value;
    const jump = -16 * Math.sin(Math.PI * window(h, 0.1, 0.32));
    const squash = interpolate(h, [0, 0.08, 0.12, 0.3, 0.36, 0.44, 1], [0, 1, 0, 0, 1, 0, 0], 'clamp');
    const wag = Math.sin(window(h, 0.48, 0.72) * Math.PI * 4) * 3 * (1 - window(h, 0.6, 0.72));
    return {
      opacity: p,
      transform: [
        { translateY: (1 - p) * 14 + jump },
        { scale: interpolate(p, [0, 0.7, 1], [0.86, 1.03, 1]) },
        { scaleX: 1 + 0.05 * squash },
        { scaleY: 1 - 0.07 * squash },
        { rotate: `${wag}deg` },
      ],
    };
  });
  const tagline = useRise(enter, 0.25, 0.6);
  const arcStyle = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - window(enter.value, 0.3, 0.75)) * 160 }] }));
  const first = useRise(enter, 0.55, 0.85, 24);
  const second = useRise(enter, 0.65, 0.95, 24);
  const third = useRise(enter, 0.75, 1, 24);

  // Each sign-in step fades in when it replaces the previous one.
  const swap = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    swap.value = 0;
    swap.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) });
  }, [s.step, reduced, swap]);
  const swapStyle = useAnimatedStyle(() => ({ opacity: swap.value, transform: [{ translateY: (1 - swap.value) * 12 }] }));

  const actionsWidth = Math.min(w * 0.8, layout.maxContentWidth);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={ios ? 'padding' : undefined}
      onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <StatusBar style="dark" />
      {/* Language right away, before any account (founder's request, 01/12/2026). */}
      <Tappable
        accessibilityRole="button"
        accessibilityLabel="Langue"
        onPress={() => setLanguageOpen(true)}
        style={[styles.language, { top: insets.top + spacing.sm }]}
        testID="welcome-language">
        <Icon name="globe" size={18} />
        <Text variant="badge">{language.toUpperCase()}</Text>
      </Tappable>
      <ActionSheet
        visible={languageOpen}
        onClose={() => setLanguageOpen(false)}
        title="Langue"
        actions={LANGUAGES.map((l) => ({
          label: l.label,
          icon: l.id === language ? ('check' as const) : ('globe' as const),
          onPress: () => useAppStore.getState().setLanguage(l.id),
          testID: `welcome-language-${l.id}`,
        }))}
      />
      <View style={[styles.top, { paddingTop: insets.top + spacing.xl }]}>
        <Animated.View style={logo}>
          <Image
            source={require('@/assets/images/logo-welcome.png')}
            style={{ width: logoWidth, height: logoWidth * LOGO_RATIO }}
            contentFit="contain"
            accessibilityRole="header"
            accessibilityLabel="4PetsGo"
          />
        </Animated.View>
        <Animated.View style={tagline}>
          <Text style={styles.tagline}>Your Pet, their care,{'\n'}one place!</Text>
        </Animated.View>
      </View>

      {/* Happy pets peeking over the arc (hidden while typing an e-mail or a code, to keep room for the keyboard). */}
      {s.step === 'choices' ? (
        <View style={[styles.pets, { marginBottom: -(spacing.xxxl + spacing.md) * 0.55 }]}>
          <HappyPets width={Math.min(w * 0.92, 390)} enter={enter} />
        </View>
      ) : null}

      {/* Cream arc rising from below, carrying the sign-in, as in the mock-up. */}
      <Animated.View
        style={[styles.arcWrap, { paddingBottom: Math.max(insets.bottom, spacing.lg) }, arcStyle]}
        onLayout={(e) => setArcAreaHeight(e.nativeEvent.layout.height)}>
        <View style={[styles.arc, { width: arc, height: arc, borderRadius: arc / 2, left: (size.width - arc) / 2 }]}>
          {/* Beige at the top of the arc, melting back into the sage background at the bottom of the screen. */}
          <LinearGradient
            colors={[colors.background, colors.background, colors.welcomeBackground]}
            locations={[0, 0.3, 1]}
            style={{ width: arc, height: arcAreaHeight }}
          />
        </View>

        <Animated.View style={[styles.actions, { width: actionsWidth }, swapStyle]}>
          {s.step === 'choices' ? (
            <>
              {ios ? (
                <Animated.View style={first}>
                  <AppleAuthentication.AppleAuthenticationButton
                    buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                    buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                    cornerRadius={radius.md}
                    style={styles.apple}
                    onPress={s.apple}
                  />
                </Animated.View>
              ) : null}
              <Animated.View style={ios ? second : first}>
                <Button
                  label="Continuer avec un e-mail"
                  icon="mail"
                  variant={ios ? 'secondary' : 'primary'}
                  onPress={() => s.go('email')}
                  testID="welcome-email"
                />
              </Animated.View>
              <Animated.View style={ios ? third : second}>
                <Tappable accessibilityRole="button" onPress={() => router.push('/onboarding/role')} style={styles.link} testID="welcome-start">
                  <Text variant="callout" color="textMuted">
                    Pas encore de compte ?
                  </Text>
                  <Text variant="bodyStrong">Créer un compte</Text>
                </Tappable>
              </Animated.View>
            </>
          ) : (
            <>
              <Tappable
                accessibilityRole="button"
                accessibilityLabel="Retour"
                onPress={() => s.go(s.step === 'code' ? 'email' : 'choices')}
                style={styles.back}
                testID="welcome-back">
                <Icon name="chevron-left" size={20} />
                <Text variant="callout">{s.step === 'code' ? 'Changer d’adresse e-mail' : 'Autres options'}</Text>
              </Tappable>
              {s.step === 'email' ? (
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
                    onSubmitEditing={() => s.emailValid && s.send()}
                    testID="signin-email"
                  />
                  <Button label="Recevoir un code" disabled={!s.emailValid} loading={s.busy} onPress={s.send} testID="signin-send" />
                </>
              ) : (
                <>
                  <Text variant="callout">
                    Un code à 6 chiffres a été envoyé à <Text variant="bodyStrong">{s.email.trim()}</Text>.
                  </Text>
                  <Input value={s.code} onChangeText={s.setCode} keyboardType="number-pad" maxLength={6} autoFocus={autoFocus} placeholder="000000" testID="signin-code" />
                  <Button label="Se connecter" disabled={s.code.trim().length !== 6} loading={s.busy} onPress={s.verify} testID="signin-verify" />
                </>
              )}
            </>
          )}
          {s.error ? (
            <Text variant="caption" color="danger" align="center" testID="signin-error">
              {s.error}
            </Text>
          ) : null}
        </Animated.View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.welcomeBackground },
  language: {
    position: 'absolute',
    right: layout.screenPadding,
    zIndex: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  top: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: layout.screenPadding },
  tagline: { fontFamily: fontFamily.bodyMedium, fontSize: 20, lineHeight: 27, color: colors.wordmark, textAlign: 'center' },
  arcWrap: { width: '100%', paddingTop: spacing.xxxl + spacing.md, overflow: 'hidden', zIndex: 1 },
  pets: { zIndex: 2 },
  arc: { position: 'absolute', top: 0, overflow: 'hidden' },
  actions: { alignSelf: 'center', gap: spacing.md },
  apple: { height: 52, width: '100%' },
  link: { alignSelf: 'center', alignItems: 'center', paddingVertical: spacing.sm, gap: 2 },
  back: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, alignSelf: 'flex-start', paddingVertical: spacing.xxs },
});
