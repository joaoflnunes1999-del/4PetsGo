import { useState } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';

import { ActionSheet, Glass, Icon, Tappable, Text } from '@/components/ui';
import { LANGUAGES, useLanguage } from '@/i18n';
import { useAppStore } from '@/store/useAppStore';
import { radius, colors, glass, spacing, themedStyles } from '@/theme';

/** Globe + "FR" / "PT": change the language before having an account (entry screen and sign-up). */
export function LanguagePill({ style, testID = 'welcome-language', onDark }: { style?: StyleProp<ViewStyle>; testID?: string; onDark?: boolean }) {
  const language = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tappable accessibilityRole="button" accessibilityLabel="Langue" onPress={() => setOpen(true)} style={[styles.pill, onDark && styles.pillDark, style]} testID={testID} glass>
        {onDark ? null : <Glass radius={radius.pill} interactive />}
        <Icon name="globe" size={18} color={onDark ? 'cream' : 'text'} />
        <Text variant="badge" color={onDark ? 'cream' : 'text'}>{language.toUpperCase()}</Text>
      </Tappable>
      <ActionSheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Langue"
        actions={LANGUAGES.map((l) => ({
          label: l.label,
          icon: l.id === language ? ('check' as const) : ('globe' as const),
          onPress: () => useAppStore.getState().setLanguage(l.id),
          testID: `${testID}-${l.id}`,
        }))}
      />
    </>
  );
}

const styles = themedStyles(() => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
  },
  /** On the forest head of the sign-up slides: cream on cream glass. */
  pillDark: { backgroundColor: colors.creamGlass, boxShadow: glass.tintedRim },
}));
