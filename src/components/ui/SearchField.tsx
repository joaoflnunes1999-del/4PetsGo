import { Platform, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { stripInvisible } from '@/features/security/sanitize';
import { tr, useLanguage } from '@/i18n';
import { colors, radius, spacing, typography, themedStyles } from '@/theme';

import { Icon } from './Icon';
import { Glass } from './Glass';
import { Tappable } from './Tappable';
import { useConcentricRadius } from './Concentric';

type Props = Omit<TextInputProps, 'style'> & {
  value: string;
  onChangeText: (text: string) => void;
  /** 'card': white field with a hairline, for cream grounds (home). */
  variant?: 'filled' | 'card';
  /** Ground of the `card` variant when it is not white (Owner home: cream glass). */
  surface?: { background: string; border: string };
};

/** iOS-style search field: grey capsule, magnifier, clear button once something is typed. */
export function SearchField({ value, onChangeText, variant = 'filled', surface, ...rest }: Props) {
  const lang = useLanguage();
  // Concentric corners inside a Card or a Sheet.
  const corner = useConcentricRadius(variant === 'card' ? radius.lg : radius.md);
  return (
    <View style={[styles.field, variant === 'card' ? styles.card : null, surface ? (variant === 'card' ? { borderColor: surface.border } : { backgroundColor: surface.background, borderColor: surface.border }) : null, { borderRadius: corner }]}>
      {variant === 'card' ? <Glass radius={corner} fill={surface?.background} /> : null}
      <Icon name="search" size={18} color="textSubtle" />
      <TextInput
        value={value}
        onChangeText={(t) => onChangeText(stripInvisible(t))}
        maxLength={80}
        placeholderTextColor={colors.textSubtle}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="never"
        accessibilityRole="search"
        style={styles.input}
        {...rest}
        placeholder={rest.placeholder ? tr(rest.placeholder, lang) : undefined}
        accessibilityLabel={rest.accessibilityLabel ? tr(rest.accessibilityLabel, lang) : undefined}
      />
      {value ? (
        <Tappable accessibilityRole="button" accessibilityLabel="Effacer la recherche" onPress={() => onChangeText('')}>
          <Icon name="x-circle" size={18} color="textSubtle" />
        </Tappable>
      ) : null}
    </View>
  );
}

const styles = themedStyles(() => ({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.field,
  },
  card: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, minHeight: 52, borderRadius: radius.lg },
  input: {
    flex: 1,
    // Above the absolute glass layer: on the web an unpositioned <input> was painted under it (typed text invisible).
    position: 'relative',
    ...typography.body,
    color: colors.text,
    paddingVertical: spacing.sm,
    ...(Platform.OS === 'web' ? ({ outlineWidth: 0, outlineStyle: 'none' } as object) : null),
  },
}));
