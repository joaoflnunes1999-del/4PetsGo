import { useState } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';

import { ActionSheet, Glass, Icon, Tappable, Text } from '@/components/ui';
import { LANGUAGES, useLanguage } from '@/i18n';
import { useAppStore } from '@/store/useAppStore';
import { radius, spacing, themedStyles } from '@/theme';

/** Globe + "FR" / "PT": change the language before having an account (entry screen and sign-up). */
export function LanguagePill({ style, testID = 'welcome-language' }: { style?: StyleProp<ViewStyle>; testID?: string }) {
  const language = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tappable accessibilityRole="button" accessibilityLabel="Langue" onPress={() => setOpen(true)} style={[styles.pill, style]} testID={testID} glass>
        <Glass radius={radius.pill} interactive />
        <Icon name="globe" size={18} color="text" />
        <Text variant="badge" color="text">{language.toUpperCase()}</Text>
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
}));
