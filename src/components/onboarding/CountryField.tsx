import { useState } from 'react';
import { View } from 'react-native';

import { ActionSheet, Icon, Tappable, Text } from '@/components/ui';
import type { Country } from '@/domain/types';
import { OPEN_COUNTRY_CODES, countryName } from '@/features/locale/countries';
import { tr, useLanguage } from '@/i18n';
import { colors, radius, spacing, themedStyles } from '@/theme';

/**
 * The country of an address typed by hand (Europe, 04/12/2026): its postal codes, its minimum prices and its
 * currency follow. Starts on the device's country; the list is sorted by name in the member's language and holds
 * only the open countries (France first, 05/12/2026: hidden while France is the only one).
 */
export function CountryField({ value, onChange, testID }: { value: Country; onChange: (c: Country) => void; testID: string }) {
  const [open, setOpen] = useState(false);
  const lang = useLanguage();
  const sorted = [...OPEN_COUNTRY_CODES].sort((a, b) => tr(countryName(a), lang).localeCompare(tr(countryName(b), lang), lang));
  // France first (05/12/2026): with a single open country there is nothing to choose.
  if (sorted.length < 2) return null;
  return (
    <View style={styles.wrap}>
      <Text variant="label" color="textMuted" style={styles.label}>
        Pays
      </Text>
      <Tappable accessibilityRole="button" accessibilityLabel={tr(countryName(value), lang)} onPress={() => setOpen(true)} style={styles.field} testID={testID}>
        <Icon name="globe" size={18} color="textMuted" />
        <Text variant="body" style={styles.flex}>
          {countryName(value)}
        </Text>
        <Icon name="chevron-down" size={18} color="textMuted" />
      </Tappable>
      <ActionSheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Pays"
        actions={sorted.map((c) => ({
          label: countryName(c),
          icon: c === value ? ('check' as const) : undefined,
          onPress: () => onChange(c),
          testID: `${testID}-${c}`,
        }))}
      />
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { gap: spacing.xs },
  label: { marginLeft: spacing.xxs },
  flex: { flex: 1 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.field,
  },
}));
