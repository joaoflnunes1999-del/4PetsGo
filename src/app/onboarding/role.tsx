import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { HappyPets } from '@/components/intro/HappyPets';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { Icon, Tappable, Text } from '@/components/ui';
import { colors, radius, shadow, spacing } from '@/theme';

// People and their pets (founder's request, 01/12/2026). Unsplash photos, see assets/images/signup/CREDITS.md.
const FRENCHIE = require('@/assets/images/signup/frenchie.jpg');
const WHITE_CAT = require('@/assets/images/signup/white-cat.jpg');
const SITTER = require('@/assets/images/signup/sitter-woman.jpg');
const HEADER = [
  require('@/assets/images/signup/hug-golden.jpg'),
  require('@/assets/images/signup/aussie-puppy.jpg'),
  require('@/assets/images/signup/tabby.jpg'),
] as const;

function Bubble({ source, size, style }: { source: number; size: number; style?: object }) {
  return <Image source={source} style={[styles.bubble, { width: size, height: size, borderRadius: size / 2 }, style]} contentFit="cover" />;
}

function RoleCard({ photos, badge, title, body, onPress, testID }: { photos: React.ReactNode; badge: 'mci:paw' | 'mci:hand-heart'; title: string; body: string; onPress: () => void; testID: string }) {
  return (
    <Tappable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={styles.card} testID={testID}>
      <View style={styles.photos}>
        {photos}
        <View style={styles.badge}>
          <Icon name={badge} size={14} color={colors.textInverse} />
        </View>
      </View>
      <View style={styles.text}>
        <Text variant="title">{title}</Text>
        <Text variant="callout" color="textMuted">
          {body}
        </Text>
      </View>
      <Icon name="chevron-right" color="textSubtle" />
    </Tappable>
  );
}

/** "Créer un compte": choose how you will use 4PetsGo, in the design of the entry screen (01/12/2026). */
export default function RoleScreen() {
  return (
    <OnboardingShell
      step={1}
      steps={3}
      title="Comment allez-vous utiliser 4PetsGo ?"
      subtitle="Vous pourrez proposer vos services plus tard depuis le même compte."
      hero={(enter) => <HappyPets width={340} enter={enter} photos={HEADER} />}
      footer={
        <Tappable accessibilityRole="button" onPress={() => router.replace('/welcome')} style={styles.signIn} testID="role-sign-in">
          <Text variant="callout" color="textMuted">
            Déjà un compte ?
          </Text>
          <Text variant="bodyStrong">Se connecter</Text>
        </Tappable>
      }>
      <RoleCard
        testID="role-owner"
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
