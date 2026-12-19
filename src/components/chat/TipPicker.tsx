import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip, ConcentricView, Icon, Input, Text } from '@/components/ui';
import type { Currency } from '@/domain/types';
import { formatMoney } from '@/features/pricing/pricing';
import { feeRule, parseTipAmount, TIP_PRESETS_CENTS, tipAmountValid, tipSplit, type TipSettings } from '@/features/tips/tips';
import { useT } from '@/i18n';
import { colors, radius, spacing, themedStyles } from '@/theme';

/** undefined = nothing chosen yet, 0 = « Aucun », otherwise the tip in cents (invalid typed amounts: NaN). */
export type TipChoice = number | undefined;

/** The tip asked with the review (founder's request of 19/12/2026, like Uber): 5 / 10 / 15 / Aucun or another amount. */
export function TipPicker({ value, onChange, currency, settings, sitterName }: { value: TipChoice; onChange: (v: TipChoice) => void; currency: Currency; settings: TipSettings; sitterName: string }) {
  const t = useT();
  const [other, setOther] = useState(false);
  const [text, setText] = useState('');
  const money = (c: number) => formatMoney(c, currency);
  const typed = parseTipAmount(text);
  const amount = value && value > 0 ? value : undefined;
  const split = amount ? tipSplit(amount, settings) : undefined;
  const pick = (v: number) => {
    setOther(false);
    setText('');
    onChange(v);
  };
  return (
    <ConcentricView style={styles.box} testID="tip-picker">
      <View style={styles.head}>
        <Icon name="heart" size={18} color="accentStrong" />
        <View style={styles.flex}>
          <Text variant="bodyStrong">{t('Un pourboire pour {0} ?').replace('{0}', sitterName)}</Text>
          <Text variant="caption" color="textMuted">
            Facultatif · sans commission
          </Text>
        </View>
      </View>
      <View style={styles.chips}>
        {TIP_PRESETS_CENTS.map((c) => (
          <Chip key={c} label={money(c)} selected={!other && value === c} onPress={() => pick(c)} testID={`tip-${c}`} />
        ))}
        <Chip label="Aucun" selected={!other && value === 0} onPress={() => pick(0)} testID="tip-none" />
        <Chip
          label="Autre montant"
          selected={other}
          onPress={() => {
            setOther(true);
            onChange(tipAmountValid(typed, settings) ? typed : Number.NaN);
          }}
          testID="tip-other"
        />
      </View>
      {other ? (
        <Input
          label="Montant du pourboire"
          value={text}
          onChangeText={(v) => {
            setText(v);
            const c = parseTipAmount(v);
            onChange(tipAmountValid(c, settings) ? c : Number.NaN);
          }}
          keyboardType="decimal-pad"
          suffix={currency === 'EUR' ? '€' : 'CHF'}
          maxLength={7}
          helper={t('Minimum {0} · maximum {1}').replace('{0}', money(settings.minCents)).replace('{1}', money(settings.maxCents))}
          error={text && !tipAmountValid(typed, settings) ? t('Minimum {0} · maximum {1}').replace('{0}', money(settings.minCents)).replace('{1}', money(settings.maxCents)) : undefined}
          testID="tip-amount"
        />
      ) : null}
      {split ? (
        <View style={styles.split} testID="tip-split">
          <View style={styles.line}>
            <Text variant="callout" color="textMuted" style={styles.flex}>
              {t('{0} reçoit').replace('{0}', sitterName)}
            </Text>
            <Text variant="bodyStrong" testID="tip-net">
              {money(split.netCents)}
            </Text>
          </View>
          <View style={styles.line}>
            <Text variant="callout" color="textMuted" style={styles.flex}>
              {t('Frais de paiement ({0})').replace('{0}', feeRule(settings, money))}
            </Text>
            <Text variant="callout" testID="tip-fee">
              {money(split.feeCents)}
            </Text>
          </View>
          <Text variant="caption" color="textMuted">
            Les frais couvrent la banque et la carte. Paiement séparé, par carte ou Apple Pay.
          </Text>
        </View>
      ) : null}
    </ConcentricView>
  );
}

/** « Publier mon avis · payer 10,00 € » once a tip is chosen. */
export const tipReady = (v: TipChoice) => v !== undefined && !Number.isNaN(v);

const styles = themedStyles(() => ({
  box: { backgroundColor: colors.accentSoft, borderRadius: radius.lg, padding: spacing.md, gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  split: { gap: spacing.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
}));
