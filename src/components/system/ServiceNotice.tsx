import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Icon, Text, ConcentricView } from '@/components/ui';
import { colors, layout, radius, shadow, spacing, themedStyles } from '@/theme';

/**
 * Shown instead of any error page (founder's decision, 01/12/2026): a calm card over the app's ground that says
 * the action is momentarily unavailable, with a way to try again and a way home. Never a technical message.
 */
export function ServiceNotice({ onRetry }: { onRetry?: () => void }) {
  const home = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };
  return (
    <View style={styles.root} testID="service-notice">
      <ConcentricView style={styles.card} accessibilityRole="alert">
        <View style={styles.badge}>
          <Icon name="refresh-cw" size={24} color="primary" />
        </View>
        <Text variant="displayS" align="center" accessibilityRole="header">
          Service momentanément indisponible
        </Text>
        <Text variant="body" color="textMuted" align="center">
          Cette fonction ne répond pas pour le moment. Vos informations sont bien enregistrées : réessayez dans quelques instants.
        </Text>
        {onRetry ? <Button label="Réessayer" onPress={onRetry} testID="service-notice-retry" /> : null}
        <Button label="Retour à l’accueil" variant={onRetry ? 'secondary' : 'primary'} onPress={home} testID="service-notice-home" />
      </ConcentricView>
    </View>
  );
}

const styles = themedStyles(() => ({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: layout.screenPadding, backgroundColor: colors.groupedBackground },
  card: {
    width: '100%',
    maxWidth: 440,
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    alignItems: 'stretch',
    ...shadow.floating,
  },
  badge: { alignSelf: 'center', width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandSurface },
}));
