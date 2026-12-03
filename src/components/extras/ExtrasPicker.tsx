import { StyleSheet, View } from 'react-native';

import { Card, Chip, Input, Stepper, Text } from '@/components/ui';
import type { Currency } from '@/domain/types';
import { EXTRA_MAX_QTY, EXTRA_MIN_CENTS, extraInfo, type ExtraKey } from '@/features/extras/extras';
import { formatMoney, parseMoneyInput } from '@/features/pricing/pricing';
import { spacing } from '@/theme';

export type ExtraDraft = { on: boolean; qty: number; price: string };
export type ExtrasDraft = Partial<Record<ExtraKey, ExtraDraft>>;

/** The price typed for an extra, or an error (at least 1 € / CHF 1 per unit). */
export function extraPriceOf(d: ExtraDraft | undefined, currency: Currency): { cents?: number; error?: string } {
  if (!d?.on) return {};
  const cents = parseMoneyInput(d.price);
  if (!d.price || Number.isNaN(cents)) return { error: 'Indiquez un prix' };
  if (cents < EXTRA_MIN_CENTS) return { error: `Au moins ${formatMoney(EXTRA_MIN_CENTS, currency)}` };
  return { cents };
}

/**
 * Owner's request (« Ma vitrine », 4PetsGo Pro): the extras the chosen Pet Sitters offer, with a quantity for those
 * paid per unit and the Owner's price for each (the Pet Sitter answers with their own prices).
 */
export function ExtrasPicker({
  offered,
  draft,
  onChange,
  currency,
  offeredBy,
}: {
  offered: ExtraKey[];
  draft: ExtrasDraft;
  onChange: (next: ExtrasDraft) => void;
  currency: Currency;
  /** With several Pet Sitters: who offers each extra. */
  offeredBy?: Partial<Record<ExtraKey, string>>;
}) {
  const set = (k: ExtraKey, patch: Partial<ExtraDraft>) => onChange({ ...draft, [k]: { on: false, qty: 1, price: '', ...draft[k], ...patch } });
  return (
    <Card tone="muted" style={styles.gap} testID="request-extras">
      <Text variant="bodyStrong">Extras (facultatif)</Text>
      <Text variant="caption" color="textMuted">
        Proposez un prix pour chaque extra, comme pour la garde. Le Pet Sitter peut répondre avec ses prix.
      </Text>
      <View style={styles.chips}>
        {offered.map((k) => (
          <Chip key={k} label={extraInfo(k).label} icon={extraInfo(k).icon} selected={!!draft[k]?.on} onPress={() => set(k, { on: !draft[k]?.on })} testID={`request-extra-${k}`} />
        ))}
      </View>
      {offered
        .filter((k) => draft[k]?.on)
        .map((k) => {
          const info = extraInfo(k);
          const d = draft[k]!;
          return (
            <View key={k} style={styles.gap} testID={`request-extra-row-${k}`}>
              <Text variant="bodyStrong">{info.label}</Text>
              {offeredBy?.[k] ? (
                <Text variant="caption" color="textMuted">
                  {`Proposé par ${offeredBy[k]}`}
                </Text>
              ) : null}
              {info.kind === 'unit' ? <Stepper label="Nombre" value={d.qty} onChange={(qty) => set(k, { qty })} min={1} max={EXTRA_MAX_QTY} /> : null}
              <Input
                label={info.kind === 'unit' ? 'Votre prix par unité' : 'Votre prix pour le séjour'}
                value={d.price}
                onChangeText={(price) => set(k, { price })}
                keyboardType="decimal-pad"
                placeholder={formatMoney(EXTRA_MIN_CENTS, currency)}
                suffix={currency === 'EUR' ? '€' : 'CHF'}
                error={d.price ? extraPriceOf(d, currency).error : undefined}
                testID={`request-extra-price-${k}`}
              />
            </View>
          );
        })}
    </Card>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
