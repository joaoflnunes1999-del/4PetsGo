import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ActionSheet, Icon, Input, Tappable, Text } from '@/components/ui';
import { DIAL_CODES, dialFor, phoneExample, toE164 } from '@/features/account/signup';
import { colors, spacing, themedStyles } from '@/theme';

/**
 * A phone field with the country's dialling code in front (Pet Sitter sign-up; care sheet phones, founder's request
 * of 01/01/2027). The member types the national number; the code opens the list of countries. The hint is a mobile
 * number of that country, and a number that cannot fit it is flagged once 6 digits are typed.
 */
export function PhoneInput({
  label,
  required,
  dialIso,
  onDialChange,
  value,
  onChangeText,
  error,
  testID,
  dialTestID,
}: {
  label: string;
  required?: boolean;
  dialIso: string;
  onDialChange: (iso: string) => void;
  value: string;
  onChangeText: (text: string) => void;
  /** An error from elsewhere (otherwise the length check of the country). */
  error?: string;
  testID: string;
  dialTestID?: string;
}) {
  const [open, setOpen] = useState(false);
  const dial = dialFor(dialIso);
  const tooShortOrLong = value.replace(/\D/g, '').length >= 6 && !toE164(dial, value) ? 'Numéro incomplet ou trop long pour ce pays' : undefined;
  return (
    <>
      <Input
        label={label}
        required={required}
        value={value}
        onChangeText={onChangeText}
        keyboardType="phone-pad"
        autoComplete="tel"
        placeholder={phoneExample(dial)}
        maxLength={20}
        error={error ?? tooShortOrLong}
        leading={
          <Tappable
            accessibilityRole="button"
            accessibilityLabel="Indicatif du pays"
            onPress={() => setOpen(true)}
            style={styles.dial}
            testID={dialTestID ?? `${testID}-dial`}>
            <Text variant="bodyStrong">{dial.dial}</Text>
            <Icon name="chevron-down" size={14} color="textMuted" />
          </Tappable>
        }
        testID={testID}
      />
      <ActionSheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Indicatif du pays"
        actions={DIAL_CODES.map((c) => ({
          label: `${c.country} (${c.dial})`,
          icon: c.iso === dialIso ? ('check' as const) : undefined,
          onPress: () => onDialChange(c.iso),
          testID: `dial-${c.iso}`,
        }))}
      />
    </>
  );
}

const styles = themedStyles(() => ({
  dial: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingRight: spacing.sm,
    marginRight: spacing.xs,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.border,
  },
}));
