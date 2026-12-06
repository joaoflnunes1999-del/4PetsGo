import { useState } from 'react';
import { View } from 'react-native';

import { Button, Input, Sheet, Text } from '@/components/ui';
import type { Currency } from '@/domain/types';
import { EXTRA_MIN_CENTS, extraInfo, type ExtraPrices, type RequestExtra } from '@/features/extras/extras';
import { formatMoney, parseMoneyInput } from '@/features/pricing/pricing';
import { spacing } from '@/theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  currency: Currency;
  floorCents: number;
  /** The current price of the stay (without the extras). */
  currentCents: number;
  offersLeft: number;
  title: string;
  /** Pet Sitter: the amounts are what they receive (commission already taken off). */
  netAmounts?: boolean;
  /** « Ma vitrine » extras of the thread and their current prices (shown as typed: net for the Pet Sitter). */
  extras?: RequestExtra[];
  currentExtraPrices?: ExtraPrices;
  /** Minimum price of an extra as typed (1 € for the Owner; what the Pet Sitter receives from 1 € for them). */
  extraFloorCents?: number;
  /** « Nuit d'essai »: its current price (as typed); a second price to counter (0 = free). */
  currentTrialCents?: number;
  onSubmit: (priceCents: number, extraPrices: ExtraPrices, trialCents?: number) => string | undefined | Promise<string | undefined>; // returns an error message, if any
};

/**
 * A counter-offer: the price of the stay (≥ the minimum) and, with extras, a price for each (founder's decision of
 * 03/12/2026: e.g. 154 € for the stay and 3 € per bath). Empty fields keep the current prices.
 */
export function CounterOfferSheet({ visible, onClose, currency, floorCents, currentCents, offersLeft, title, netAmounts, extras = [], currentExtraPrices, extraFloorCents = EXTRA_MIN_CENTS, currentTrialCents, onSubmit }: Props) {
  const [trialValue, setTrialValue] = useState('');
  const trialCents = trialValue ? parseMoneyInput(trialValue) : currentTrialCents;
  const trialError = trialValue && (trialCents === undefined || Number.isNaN(trialCents) || trialCents < 0) ? 'Montant invalide' : undefined;
  const [value, setValue] = useState('');
  const [extraValues, setExtraValues] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string>();
  const cents = value ? parseMoneyInput(value) : currentCents;
  const localError =
    value && Number.isNaN(cents)
      ? 'Montant invalide'
      : value && cents < floorCents
        ? `Prix minimum : ${formatMoney(floorCents, currency)}`
        : undefined;
  const extraCents = (e: RequestExtra) => (extraValues[e.key] ? parseMoneyInput(extraValues[e.key]) : (currentExtraPrices?.[e.key] ?? NaN));
  const extraError = (e: RequestExtra) => {
    const c = extraCents(e);
    if (Number.isNaN(c)) return extraValues[e.key] ? 'Montant invalide' : 'Indiquez un prix';
    return c < extraFloorCents ? `Au moins ${formatMoney(extraFloorCents, currency)}` : undefined;
  };
  const changed = !!value || !!trialValue || Object.values(extraValues).some(Boolean);
  const invalid = !!localError || !!trialError || extras.some((e) => extraError(e));

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <Text variant="callout" color="textMuted" align="center">
        Offre actuelle : {formatMoney(currentCents, currency)} · Il vous reste {offersLeft} proposition{offersLeft > 1 ? 's' : ''}
      </Text>
      <Input
        label={extras.length || currentTrialCents !== undefined ? 'Garde' : undefined}
        value={value}
        onChangeText={(t) => {
          setValue(t);
          setServerError(undefined);
        }}
        keyboardType="decimal-pad"
        placeholder={formatMoney(currentCents, currency)}
        suffix={currency === 'EUR' ? '€' : 'CHF'}
        error={localError ?? serverError}
        helper={netAmounts ? `Montant que vous recevrez · minimum ${formatMoney(floorCents, currency)}` : `Prix minimum : ${formatMoney(floorCents, currency)}`}
        autoFocus
        testID="counter-input"
      />
      {extras.map((e) => {
        const info = extraInfo(e.key);
        const current = currentExtraPrices?.[e.key];
        return (
          <View key={e.key} style={{ gap: spacing.xxs }}>
            <Input
              label={info.label}
              helper={info.kind === 'unit' ? `Prix par unité · × ${e.qty}` : 'Prix pour le séjour'}
              value={extraValues[e.key] ?? ''}
              onChangeText={(t) => {
                setExtraValues((v) => ({ ...v, [e.key]: t }));
                setServerError(undefined);
              }}
              keyboardType="decimal-pad"
              placeholder={current !== undefined ? formatMoney(current, currency) : formatMoney(extraFloorCents, currency)}
              suffix={currency === 'EUR' ? '€' : 'CHF'}
              error={extraValues[e.key] || current === undefined ? extraError(e) : undefined}
              testID={`counter-extra-${e.key}`}
            />
          </View>
        );
      })}
      {currentTrialCents !== undefined ? (
        <Input
          label="Nuit d’essai"
          value={trialValue}
          onChangeText={(t) => {
            setTrialValue(t);
            setServerError(undefined);
          }}
          keyboardType="decimal-pad"
          placeholder={formatMoney(currentTrialCents, currency)}
          suffix={currency === 'EUR' ? '€' : 'CHF'}
          error={trialError}
          helper="0 = nuit d’essai gratuite"
          testID="counter-trial"
        />
      ) : null}
      <Button
        label="Envoyer la contre-proposition"
        disabled={!changed || invalid}
        onPress={async () => {
          const prices: ExtraPrices = Object.fromEntries(extras.map((e) => [e.key, extraCents(e)]));
          const err = await onSubmit(cents, prices, currentTrialCents !== undefined ? trialCents : undefined);
          if (err) setServerError(err);
          else {
            setValue('');
            setTrialValue('');
            setExtraValues({});
            onClose();
          }
        }}
        testID="counter-submit"
      />
    </Sheet>
  );
}
