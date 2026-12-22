import { useState } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import { ActionSheet, Chip, Glass, Icon, type IconName, Tappable } from '@/components/ui';
import { THEME_PREFS, type ThemePref } from '@/features/theme/themePref';
import { useAppStore } from '@/store/useAppStore';
import { radius, spacing, themedStyles } from '@/theme';

/** Night mode (18/12/2026): follow the phone, always day or always night. */
const LABEL: Record<ThemePref, string> = { auto: 'Automatique', light: 'Jour', dark: 'Nuit' };
const ICON: Record<ThemePref, IconName> = { auto: 'smartphone', light: 'sun', dark: 'moon' };

const choose = (pref: ThemePref) => useAppStore.getState().setTheme(pref);

/** Sun / moon / phone next to the language pill of the entry screen, before having an account. */
export function ThemePill({ style, testID = 'welcome-theme' }: { style?: StyleProp<ViewStyle>; testID?: string }) {
  const pref = useAppStore((s) => s.theme) ?? 'auto';
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tappable accessibilityRole="button" accessibilityLabel="Apparence" onPress={() => setOpen(true)} style={[styles.pill, style]} testID={testID} glass>
        <Glass radius={radius.pill} interactive />
        <Icon name={ICON[pref]} size={18} color="text" />
      </Tappable>
      <ActionSheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Apparence"
        actions={THEME_PREFS.map((p) => ({
          label: p === 'auto' ? 'Automatique (comme le téléphone)' : LABEL[p],
          icon: p === pref ? ('check' as const) : ICON[p],
          onPress: () => choose(p),
          testID: `${testID}-${p}`,
        }))}
      />
    </>
  );
}

/** The three choices as chips, in the Settings opened from the Profile of both roles. */
export function ThemeChips({ testID = 'settings-theme' }: { testID?: string }) {
  const pref = useAppStore((s) => s.theme) ?? 'auto';
  return (
    <View style={styles.chips}>
      {THEME_PREFS.map((p) => (
        <Chip key={p} label={LABEL[p]} selected={pref === p} onPress={() => choose(p)} testID={`${testID}-${p}`} />
      ))}
    </View>
  );
}

const styles = themedStyles(() => ({
  pill: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
}));
