import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Text } from '@/components/ui';
import { colors, fontFamily, layout, spacing } from '@/theme';

const LOGO_RATIO = 711 / 800;

/** Entry screen, reproduced from the founder's reference mock-up (27/11/2026). */
export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const w = Math.min(width, layout.maxContentWidth + 40);
  // On short screens the logo shrinks so the accent strokes never touch the top edge.
  const logoWidth = Math.min(w * 0.8, (height - insets.top) * 0.4);
  const arc = w * 1.9;
  const [arcAreaHeight, setArcAreaHeight] = useState(0);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.top, { paddingTop: insets.top + spacing.xxl }]}>
        <Image
          source={require('@/assets/images/logo-welcome.png')}
          style={{ width: logoWidth, height: logoWidth * LOGO_RATIO }}
          contentFit="contain"
          accessibilityRole="header"
          accessibilityLabel="4PetsGo"
        />
        <Text style={styles.tagline}>Your Pet, their care,{'\n'}one place!</Text>
      </View>

      {/* Cream arc with a centred pill button and a text link, as in the mock-up. */}
      <View
        style={[styles.arcWrap, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}
        onLayout={(e) => setArcAreaHeight(e.nativeEvent.layout.height)}>
        <View style={[styles.arc, { width: arc, height: arc, borderRadius: arc / 2, left: (width - arc) / 2 }]}>
          {/* Beige at the top of the arc, melting back into the sage background at the bottom of the screen. */}
          <LinearGradient
            colors={[colors.background, colors.background, colors.welcomeBackground]}
            locations={[0, 0.3, 1]}
            style={{ width: arc, height: arcAreaHeight }}
          />
        </View>
        <View style={[styles.actions, { width: Math.min(w * 0.76, layout.maxContentWidth) }]}>
          <Button label="Se connecter" onPress={() => router.push('/auth/sign-in')} testID="welcome-sign-in" />
          <Pressable accessibilityRole="button" onPress={() => router.push('/onboarding/role')} style={styles.link} testID="welcome-start">
            <Text variant="bodyStrong">Créer un compte</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.welcomeBackground },
  top: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: layout.screenPadding },
  tagline: { fontFamily: fontFamily.bodyMedium, fontSize: 20, lineHeight: 27, color: colors.wordmark, textAlign: 'center' },
  arcWrap: { width: '100%', paddingTop: spacing.xxxl + spacing.lg, overflow: 'hidden' },
  arc: { position: 'absolute', top: 0, overflow: 'hidden' },
  actions: { alignSelf: 'center', gap: spacing.lg },
  link: { alignSelf: 'center', paddingVertical: spacing.sm },
});
