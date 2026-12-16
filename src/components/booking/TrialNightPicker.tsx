import { ScrollView, StyleSheet, View } from 'react-native';

import { Card, Chip, Icon, Input, Tappable, Text } from '@/components/ui';
import type { Currency } from '@/domain/types';
import { TRIAL_MAX_CENTS } from '@/features/booking/trialNight';
import { formatMoney, parseMoneyInput } from '@/features/pricing/pricing';
import { formatDay } from '@/lib/dates';
import { colors, radius, spacing } from '@/theme';
import { blockTabSwipe } from '@/components/navigation/TabSwipe';

export type TrialDraft = { on: boolean; date?: string; price: string };

/** The Owner's trial price as cents (empty = free), or an error. */
export function trialPriceOf(draft: TrialDraft): { cents?: number; error?: string } {
  if (!draft.price.trim()) return { cents: 0 };
  const c = parseMoneyInput(draft.price);
  if (Number.isNaN(c) || c < 0 || c > TRIAL_MAX_CENTS) return { error: 'Montant invalide' };
  return { cents: c };
}

/**
 * « Nuit d'essai » in a boarding request (founder's decision of 06/12/2026): one night at the Pet Sitter's, 2 to 14
 * days before the stay, so that both meet the pet and see how it goes. The Owner proposes its price (0 = free).
 */
export function TrialNightPicker({ draft, onChange, days, currency }: { draft: TrialDraft; onChange: (d: TrialDraft) => void; days: string[]; currency: Currency }) {
  const price = trialPriceOf(draft);
  return (
    <Card style={styles.card} testID="trial-card">
      <Tappable
        accessibilityRole="switch"
        accessibilityState={{ checked: draft.on }}
        onPress={() => onChange({ ...draft, on: !draft.on, date: draft.date ?? days[Math.max(0, days.length - 2)] })}
        style={styles.row}
        testID="trial-toggle">
        <View style={styles.icon}>
          <Icon name="mci:weather-night" size={20} color="primary" />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">Nuit d’essai</Text>
          <Text variant="caption" color="textMuted">
            Une nuit chez le Pet Sitter avant la garde, pour faire connaissance.
          </Text>
        </View>
        <View style={[styles.switch, draft.on ? styles.switchOn : null]}>
          <View style={[styles.knob, draft.on ? styles.knobOn : null]} />
        </View>
      </Tappable>
      {draft.on ? (
        <>
          <Text variant="label" color="textMuted">
            Date de la nuit d’essai
          </Text>
          <ScrollView onTouchStart={blockTabSwipe} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
            {days.map((d) => (
              <Chip key={d} label={formatDay(d)} selected={draft.date === d} onPress={() => onChange({ ...draft, date: d })} testID={`trial-day-${d}`} />
            ))}
          </ScrollView>
          <Input
            label="Prix proposé pour la nuit d’essai"
            value={draft.price}
            onChangeText={(t) => onChange({ ...draft, price: t })}
            keyboardType="decimal-pad"
            placeholder={formatMoney(0, currency)}
            suffix={currency === 'EUR' ? '€' : 'CHF'}
            error={price.error}
            helper="Laissez vide pour la proposer gratuite. Le Pet Sitter peut aussi vous l’offrir."
            testID="trial-price"
          />
          <View style={styles.note}>
            <Icon name="info" size={16} color="primary" />
            <Text variant="caption" style={styles.flex}>
              Après la nuit, vous choisissez : on continue, ou vous annulez la garde et le prix de la garde vous est remboursé à 100 %. La nuit d’essai reste due au Pet Sitter.
            </Text>
          </View>
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brandSurface, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  switch: { width: 48, height: 28, borderRadius: 14, backgroundColor: colors.border, padding: 3, justifyContent: 'center' },
  switchOn: { backgroundColor: colors.primary },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.surface },
  knobOn: { alignSelf: 'flex-end' },
  days: { gap: spacing.xs, paddingVertical: 2 },
  note: { flexDirection: 'row', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.brandSurface },
});
