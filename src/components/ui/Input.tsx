import { useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform, TextInput, View, type TextInputProps } from 'react-native';
import Animated from 'react-native-reanimated';

import { FIELD_MAX, stripInvisible } from '@/features/security/sanitize';
import { tr, useLanguage } from '@/i18n';
import { colors, radius, spacing, typography, themedStyles } from '@/theme';

import { Text } from './Text';
import { useConcentricRadius } from './Concentric';
import { FlagContext } from './RevealTarget';
import { useShake } from './useShake';

type Props = TextInputProps & {
  label?: string;
  helper?: string;
  error?: string;
  suffix?: string;
  /** Element inside the field, before the text (e.g. a dialling code). */
  leading?: ReactNode;
  /** Element inside the field, after the text (e.g. show / hide the password). */
  trailing?: ReactNode;
  /** Colour of the helper line (green for « disponible »). */
  helperColor?: 'textMuted' | 'success';
  /** Required field: a red « * » after the label (founder's request of 12/12/2026). */
  required?: boolean;
  /**
   * An error shown elsewhere (e.g. « Mot de passe incorrect » under the sign-in button): each new value shakes the
   * field like its own `error` does (motion rule 2).
   */
  shake?: unknown;
};

/** The red « * » of a required field (labels of `Input`, section titles of the sign-up forms). */
export function RequiredMark({ variant = 'label' }: { variant?: 'label' | 'title' }) {
  return (
    <Text variant={variant} color="danger" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      *
    </Text>
  );
}

export function Input({ label, helper, error, suffix, leading, trailing, helperColor = 'textMuted', required, shake, multiline, style, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  // Inside the field a continue button points to (<RevealTarget>): its short message, red and a shake at each press.
  const flagCtx = useContext(FlagContext);
  const claim = flagCtx?.claim;
  useEffect(() => claim?.(), [claim]);
  const flag = flagCtx?.field ? flagCtx.flag : null;
  const shown = error || flag?.text;
  const shaking = useShake(flag ? `flag-${flag.n}` : error || shake);
  const lang = useLanguage();
  // Concentric corners inside a Card or a Sheet.
  const corner = useConcentricRadius(radius.md);
  return (
    <View style={styles.wrap}>
      {label ? (
        <View style={styles.labelRow}>
          <Text variant="label" color="textMuted">
            {label}
          </Text>
          {required ? <RequiredMark /> : null}
        </View>
      ) : null}
      <Animated.View
        style={[
          shaking,
          styles.field,
          { borderRadius: corner },
          multiline ? styles.multiline : null,
          focused ? styles.focused : null,
          shown ? styles.errored : null,
        ]}>
        {leading}
        <TextInput
          accessibilityLabel={label ? `${tr(label, lang)}${required ? ' *' : ''}` : undefined}
          placeholderTextColor={colors.textSubtle}
          multiline={multiline}
          // Every field caps its length and drops invisible / control characters as they are typed
          // (passwords are left exactly as typed). The full cleaning happens before sending, and again in the database.
          maxLength={multiline ? FIELD_MAX.multiline : FIELD_MAX.line}
          {...rest}
          onChangeText={rest.onChangeText ? (t) => rest.onChangeText!(rest.secureTextEntry ? t : stripInvisible(t)) : undefined}
          placeholder={rest.placeholder ? tr(rest.placeholder, lang) : undefined}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.input, multiline ? styles.inputMultiline : null, style]}
        />
        {suffix ? (
          <Text variant="callout" color="textMuted">
            {suffix}
          </Text>
        ) : null}
        {trailing}
      </Animated.View>
      {shown ? (
        <Text variant="caption" color="danger" testID={flag && !error ? 'missing-flag' : undefined}>
          {shown}
        </Text>
      ) : helper ? (
        <Text variant="caption" color={helperColor}>
          {helper}
        </Text>
      ) : null}
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { gap: spacing.xs },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xxs, marginLeft: spacing.xxs },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    // 2 pt border always (same colour as the field at rest) so focus never shifts the layout.
    borderWidth: 2,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.field,
    gap: spacing.sm,
  },
  multiline: { alignItems: 'flex-start', paddingVertical: spacing.md },
  focused: { borderColor: colors.primary },
  errored: { borderColor: colors.danger },
  input: {
    flex: 1,
    // Web: a text field has an intrinsic width; without this, a narrow field pushed its suffix (CHF, m²) outside.
    minWidth: 0,
    ...typography.body,
    color: colors.text,
    paddingVertical: spacing.sm,
    // Web: the field's own border shows focus (2 pt green), so drop the browser's inner outline.
    ...(Platform.OS === 'web' ? ({ outlineWidth: 0, outlineStyle: 'none' } as object) : null),
  },
  inputMultiline: { minHeight: 84, textAlignVertical: 'top', paddingVertical: 0 },
}));
