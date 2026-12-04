import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { signOutRemote } from '@/lib/remote';
import { useSignedInProfile } from '@/lib/supabase';
import { usePrefetchRoutes } from '@/lib/usePrefetchRoutes';
import { ADMIN_ROUTE } from '@/lib/admin';
import { isAdminSession } from '@/store/accountSync';
import { useAppStore } from '@/store/useAppStore';
import { Icon, Tappable, Text } from '@/components/ui';
import { colors, radius, shadow, spacing } from '@/theme';

// People and their pets (founder's request, 01/12/2026). Unsplash photos, see assets/images/signup/CREDITS.md.
const FRENCHIE = require('@/assets/images/signup/frenchie.jpg');
const WHITE_CAT = require('@/assets/images/signup/white-cat.jpg');
const SITTER = require('@/assets/images/signup/sitter-woman.jpg');


function Bubble({ source, size, style }: { source: number; size: number; style?: object }) {
  return <Image source={source} style={[styles.bubble, { width: size, height: size, borderRadius: size / 2 }, style]} contentFit="cover" />;
}

function RoleCard({ photos, badge, title, body, onPress, testID, compact }: { photos: React.ReactNode; badge: 'mci:paw' | 'mci:hand-heart'; title: string; body: string; onPress: () => void; testID: string; compact?: boolean }) {
  return (
    <Tappable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={[styles.card, compact ? styles.cardCompact : null]} testID={testID}>
      <View style={styles.photos}>
        {photos}
        <View style={styles.badge}>
          <Icon name={badge} size={14} color={colors.textInverse} />
        </View>
      </View>
      <View style={styles.text}>
        <Text variant="title">{title}</Text>
        <Text variant={compact ? 'caption' : 'callout'} color="textMuted">
          {body}
        </Text>
      </View>
      <Icon name="chevron-right" color="textSubtle" />
    </Tappable>
  );
}

/** "Créer un compte": choose how you will use 4PetsGo, in the design of the entry screen (01/12/2026). */
export default function RoleScreen() {
  usePrefetchRoutes(['owner', 'sitter']);
  // Signed in with Google (or Apple) but no 4PetsGo profile yet: this page was opened in place of the entry screen,
  // and the entry screen sends such a session straight back here. « Retour » therefore cancels this sign-up: the
  // session ends on this device and the entry screen offers every way in again (founder's report, 03/12/2026).
  const social = useSignedInProfile();
  // The admin account has no profile on purpose: it never stays here, whatever led to this page (04/12/2026).
  useEffect(() => {
    if (!social) return;
    let alive = true;
    isAdminSession().then((admin) => {
      if (admin && alive) router.replace(ADMIN_ROUTE as Href);
    });
    return () => {
      alive = false;
    };
  }, [social]);
  const cancelSignUp = social
    ? async () => {
        await signOutRemote().catch(() => undefined);
        useAppStore.getState().forgetAccount();
        router.replace('/welcome');
      }
    : undefined;
  // Both choices must be visible without scrolling (founder's requests of 02/12/2026): no pet bubbles on this page,
  // and on very short screens (phone browser with its toolbars) the cards get tighter.
  const { height } = useWindowDimensions();
  const compact = height < 640;
  return (
    <OnboardingShell
      riseIn
      onBack={cancelSignUp}
      step={1}
      steps={3}
      title="Comment allez-vous utiliser 4PetsGo ?"
      subtitle="Vous pourrez proposer vos services plus tard depuis le même compte."
      // Same bubbles as the entry screen (beagle, waving cat, Australian shepherd): the page continues it.
      footer={
        <Tappable accessibilityRole="button" onPress={() => router.replace('/welcome?signin=1')} style={styles.signIn} testID="role-sign-in">
          <Text variant="callout" color="textMuted">
            Déjà un compte ?
          </Text>
          <Text variant="bodyStrong">Me connecter</Text>
        </Tappable>
      }>
      {/* An account without its profile (form lost on another browser, founder's report of 03/12/2026): say so. */}
      {social?.email ? (
        <Text variant="callout" color="textMuted" align="center" testID="role-signed-in">
          {`Votre compte ${social.email} est bien créé. Choisissez comment vous utiliserez 4PetsGo pour terminer votre profil.`}
        </Text>
      ) : null}
      <RoleCard
        testID="role-owner"
        compact={compact}
        badge="mci:paw"
        photos={
          <>
            <Bubble source={FRENCHIE} size={70} />
            <Bubble source={WHITE_CAT} size={56} style={styles.second} />
          </>
        }
        title="J’ai un animal"
        body="Créez le profil de votre compagnon et trouvez le bon Pet Sitter."
        onPress={() => router.push('/onboarding/owner')}
      />
      <RoleCard
        testID="role-sitter"
        compact={compact}
        badge="mci:hand-heart"
        photos={<Bubble source={SITTER} size={76} />}
        title="Je suis Pet Sitter"
        body="Proposez la garde, les visites ou la promenade, et progressez de Beginner à Master."
        onPress={() => router.push('/onboarding/sitter')}
      />
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow.floating,
    shadowOpacity: 0.06,
  },
  cardCompact: { paddingVertical: spacing.md, gap: spacing.md },
  photos: { width: 108, height: 80, justifyContent: 'center' },
  bubble: { borderWidth: 3, borderColor: colors.surface, backgroundColor: colors.surface },
  second: { position: 'absolute', left: 48, bottom: -2 },
  badge: {
    position: 'absolute',
    left: 48,
    top: -2,
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: spacing.xs },
  signIn: { alignSelf: 'center', alignItems: 'center', paddingVertical: spacing.xs, gap: 2 },
});
