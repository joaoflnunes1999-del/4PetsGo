import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, Tappable, Text } from '@/components/ui';
import { cancellationBrackets, isStartSoon } from '@/features/booking/cancellation';
import { colors, radius, spacing } from '@/theme';

/**
 * The cancellation conditions, shown before every payment (boarding, home visit, walk; founder's decision of
 * 06/12/2026), with « J'ai lu les conditions d'annulation » to tick before paying. Green as a rule, gold « Garde
 * proche » when the mission starts within 7 days.
 */
export function CancellationTerms({ startDate, accepted, onToggle }: { startDate: string; accepted: boolean; onToggle: () => void }) {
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
      <Text variant="caption" color="textMuted">
        {days <= 1 ? 'Votre mission commence demain. Si vous annulez :' : `Votre mission commence dans ${days} jours. Si vous annulez :`}
      </Text>
      {cancellationBrackets().map((b) => (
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
        Les frais de service 4PetsGo ne sont pas remboursés. Si le Pet Sitter annule, tout vous est remboursé.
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

const styles = StyleSheet.create({
  box: { gap: spacing.xs + 2, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1.5 },
  calm: { backgroundColor: colors.surface, borderColor: colors.primarySoft },
  soon: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 2, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.primary },
});
