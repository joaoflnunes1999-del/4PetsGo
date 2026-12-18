import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, Tappable, Text } from '@/components/ui';
import { cancellationBrackets, isStartSoon } from '@/features/booking/cancellation';
import { formatDay } from '@/lib/dates';
import { colors, radius, spacing, concentricRadius, themedStyles } from '@/theme';

/**
 * The cancellation conditions, shown before every payment (boarding, home visit, walk; founder's decision of
 * 06/12/2026), with « J'ai lu les conditions d'annulation » to tick before paying. Green as a rule, gold « Garde
 * proche » when the mission starts within 7 days.
 */
export function CancellationTerms({ startDate, accepted, onToggle, trialDate, club = false }: { startDate: string; accepted: boolean; onToggle: () => void; trialDate?: string; club?: boolean }) {
  // The moment the box is shown (read once, outside render).
  const [now] = useState(() => Date.now());
  const days = Math.max(0, Math.ceil((new Date(`${startDate}T00:00:00`).getTime() - now) / 86_400_000));
  const soon = isStartSoon(startDate, now);
  return (
    <View style={[styles.box, soon ? styles.soon : styles.calm]} testID={soon ? 'cancel-terms-soon' : 'cancel-terms'}>
      <View style={styles.row}>
        <Icon name={soon ? 'alert-triangle' : 'info'} size={18} color={soon ? 'accentStrong' : 'primary'} />
        <Text variant="bodyStrong" color={soon ? 'accentStrong' : 'primary'} style={styles.flex}>
          {soon ? 'Mission proche : lisez les conditions d’annulation' : 'Conditions d’annulation'}
        </Text>
      </View>
      {/* Nuit d'essai: the conditions apply only once the Owner confirms the night went well (09/12/2026). */}
      {trialDate ? (
        <View style={styles.trial} testID="cancel-terms-trial">
          <Icon name="mci:weather-night" size={16} color="primary" />
          <Text variant="caption" style={styles.flex}>
            {`Avec la nuit d’essai du ${formatDay(trialDate)} : tant que vous n’avez pas confirmé que la nuit s’est bien passée, annuler la garde vous rembourse 100 % du prix de la garde. La nuit d’essai reste due au Pet Sitter. Les conditions ci-dessous s’appliquent ensuite.`}
          </Text>
        </View>
      ) : null}
      <Text variant="caption" color="textMuted">
        {days <= 1 ? 'Votre mission commence demain. Si vous annulez :' : `Votre mission commence dans ${days} jours. Si vous annulez :`}
      </Text>
      {club ? (
        <Text variant="caption" style={styles.bold} testID="cancel-terms-club">
          Owner Club : annulation remboursée à 100 % jusqu’à 24 h avant.
        </Text>
      ) : null}
      {cancellationBrackets(club).map((b) => (
        <View key={b.label} style={styles.line}>
          <Text variant="caption" style={styles.flex}>
            {b.label}
          </Text>
          <Text variant="caption" style={styles.bold}>
            {b.rate === 0 ? 'Non remboursé' : `${Math.round(b.rate * 100)} % remboursé`}
          </Text>
        </View>
      ))}
      <Text variant="caption" color="textMuted">
        {club
          ? 'Remboursement du prix du service ; vos frais de service 4PetsGo (1 %) ne sont pas remboursés. Si le Pet Sitter annule, tout vous est remboursé.'
          : 'Les frais de service 4PetsGo ne sont pas remboursés. Si le Pet Sitter annule, tout vous est remboursé.'}
      </Text>
      <Tappable accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} onPress={onToggle} style={styles.row} testID="cancel-terms-accept">
        <View style={[styles.check, accepted ? styles.checkOn : null]}>{accepted ? <Icon name="check" size={14} color="textInverse" /> : null}</View>
        <Text variant="callout" style={[styles.flex, styles.bold]}>
          J’ai lu les conditions d’annulation
        </Text>
      </Tappable>
    </View>
  );
}

const styles = themedStyles(() => ({
  box: { gap: spacing.xs + 2, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1.5 },
  calm: { backgroundColor: colors.surface, borderColor: colors.primarySoft },
  soon: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 2, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  flex: { flex: 1 },
  trial: { flexDirection: 'row', gap: spacing.sm, padding: spacing.sm, borderRadius: concentricRadius(radius.lg, spacing.md), backgroundColor: colors.brandSurface },
  bold: { fontWeight: '700' },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.primary },
}));
