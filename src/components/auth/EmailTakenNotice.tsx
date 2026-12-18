import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Icon, Text, ConcentricView } from '@/components/ui';
import { colors, radius, spacing, themedStyles } from '@/theme';

/**
 * Under the e-mail field of a sign-up form, when the address already has an account (founder's request of
 * 04/12/2026): say so, and offer to sign in instead (Google or e-mail, « Mot de passe oublié ? » included).
 */
export function EmailTakenNotice({ testID }: { testID?: string }) {
  return (
    <ConcentricView style={styles.box} testID={testID}>
      <View style={styles.row}>
        <Icon name="user-check" size={18} color="danger" />
        <Text variant="callout" style={styles.flex}>
          Un compte existe déjà avec cette adresse e-mail. Connectez-vous avec Google ou avec votre mot de passe.
        </Text>
      </View>
      <Button label="Me connecter" size="sm" variant="secondary" onPress={() => router.push('/welcome?signin=1')} testID={testID ? `${testID}-signin` : undefined} />
    </ConcentricView>
  );
}

const styles = themedStyles(() => ({
  box: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.dangerSoft },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  flex: { flex: 1 },
}));
