import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { SHAKE_OFFSETS, SHAKE_STEP_MS, shouldShake } from '@/features/motion/shake';

import { FIELD_MAX, stripInvisible } from '@/features/security/sanitize';
import { tr, useLanguage } from '@/i18n';
import { colors, radius, spacing, typography, themedStyles } from '@/theme';

import { FieldGlass, fieldGround, fieldHost } from './FieldGlass';
import { Text } from './Text';
import { useConcentricRadius } from './Concentric';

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

/** Motion rule 2: a short sideways shake when an error appears or changes. "Reduce motion": none (the red stays). */
function useShake(trigger: unknown) {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);
  const previous = useRef(trigger);
  useEffect(() => {
    if (shouldShake(previous.current, trigger) && !reduced) {
      x.set(withSequence(...SHAKE_OFFSETS.map((v) => withTiming(v, { duration: SHAKE_STEP_MS }))));
    }
    previous.current = trigger;
  }, [trigger, reduced, x]);
  return useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
}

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
  const shaking = useShake(error || shake);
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
        {...fieldHost}
        style={[
          shaking,
          styles.field,
          fieldGround ? null : styles.glassy,
          { borderRadius: corner },
          multiline ? styles.multiline : null,
          focused ? styles.focused : null,
          error ? styles.errored : null,
        ]}>
        <FieldGlass />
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
      {error ? (
        <Text variant="caption" color="danger">
          {error}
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
  glassy: { backgroundColor: 'transparent', borderColor: 'transparent' },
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
