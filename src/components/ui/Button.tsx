import { LinearGradient } from 'expo-linear-gradient';
import { createContext, useContext } from 'react';
import { ActivityIndicator, StyleSheet, View, type GestureResponderEvent, type ViewStyle } from 'react-native';

import { useDelayedFlag } from '@/lib/useDelayedFlag';
import { colors, glass, gradients, radius, shadow, spacing, themedStyles } from '@/theme';

import { useConcentricRadius } from './Concentric';
import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { Tappable } from './Tappable';

type Variant = 'primary' | 'secondary' | 'ghost' | 'accent' | 'danger' | 'warm' | 'gold';

/**
 * A frame can turn its primary buttons gold (sign-up slides, founder's choice D of 17/12/2026) without each screen
 * choosing the variant itself.
 */
export const PrimaryVariantContext = createContext<'primary' | 'gold'>('primary');

type Props = {
  label: string;
  onPress: (e?: GestureResponderEvent) => void;
  variant?: Variant;
  size?: 'md' | 'sm';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
  testID?: string;
  accessibilityHint?: string;
};

const variants = (): Record<Variant, { bg: string; bgPressed: string; fg: keyof typeof colors; border?: string }> => ({
  primary: { bg: colors.action, bgPressed: colors.actionPressed, fg: 'textInverse' },
  accent: { bg: colors.accent, bgPressed: colors.accentStrong, fg: 'onAccent' },
  secondary: { bg: glass.quiet, bgPressed: glass.quietPressed, fg: 'text' },
  ghost: { bg: 'transparent', bgPressed: colors.surfaceMuted, fg: 'primary' },
  danger: { bg: colors.dangerSoft, bgPressed: colors.dangerSoft, fg: 'danger' },
  /** Map card action (v6: same forest gradient as primary). */
  warm: { bg: colors.mapAction, bgPressed: colors.actionPressed, fg: 'textInverse' },
  /** Gold gradient with dark gold text (sign-up slides). */
  gold: { bg: colors.accent, bgPressed: colors.accentStrong, fg: 'onGold' },
});

export function Button({
  label,
  onPress,
  variant: asked = 'primary',
  size = 'md',
  icon,
  disabled,
  loading,
  fullWidth = true,
  style,
  testID,
  accessibilityHint,
}: Props) {
  const primaryAs = useContext(PrimaryVariantContext);
  const variant: Variant = asked === 'primary' ? primaryAs : asked;
  const v = variants()[variant];
  // Concentric corners inside a Card or a Sheet (the capsule of the small size keeps its shape).
  const corner = { borderRadius: useConcentricRadius(radius.md) };
  // UX law 9: a quick answer (< 400 ms) never flashes a spinner; the label stays until the wait gets long.
  const slow = useDelayedFlag(!!loading);
  const inactive = disabled || loading;
  // v6 premium: the primary action is a forest gradient with a soft glow.
  const gradient = variant === 'primary' || variant === 'warm' || variant === 'gold';
  const fillShape = [corner, size === 'sm' ? styles.pill : null, style?.borderRadius !== undefined ? { borderRadius: style.borderRadius } : null];
  return (
    <Tappable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      haptic={gradient ? 'light' : 'selection'}
      glass
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        corner,
        size === 'sm' ? styles.sm : styles.md,
        gradient ? [styles.gradientBase, inactive ? null : shadow.action] : variant === 'secondary' ? null : { backgroundColor: pressed ? v.bgPressed : v.bg },
        gradient || variant === 'ghost' || variant === 'secondary' ? null : { boxShadow: variant === 'accent' ? glass.tintedRim : glass.rim },
        v.border ? { borderWidth: 1, borderColor: v.border } : null,
        fullWidth ? styles.full : styles.auto,
        inactive ? styles.disabled : null,
        style,
      ]}>
      {gradient ? (
        <LinearGradient colors={variant === 'gold' ? gradients.gold : gradients.action} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, fillShape]} />
      ) : null}
      {/* Quiet buttons are clear glass (bars and buttons only, founder's rule of 22/12/2026). */}
      {variant === 'secondary' ? <Glass radius={typeof style?.borderRadius === 'number' ? style.borderRadius : size === 'sm' ? radius.pill : corner.borderRadius} fill={glass.quiet} interactive /> : null}
      {/* Tinted glass: the rim that catches the light, over the gradient. */}
      {gradient ? <View style={[StyleSheet.absoluteFill, fillShape, { boxShadow: glass.tintedRim }]} pointerEvents="none" /> : null}
      {slow ? (
        <ActivityIndicator color={colors[v.fg]} />
      ) : (
        <View style={styles.content}>
          {icon ? <Icon name={icon} size={size === 'sm' ? 16 : 18} color={v.fg} /> : null}
          <Text variant={size === 'sm' ? 'label' : 'button'} color={v.fg} style={size === 'sm' ? styles.smLabel : null}>
            {label}
          </Text>
        </View>
      )}
    </Tappable>
  );
}

const styles = themedStyles(() => ({
  base: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  md: { minHeight: 52, paddingHorizontal: spacing.xl },
  sm: { minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: radius.pill },
  full: { alignSelf: 'stretch' },
  auto: { alignSelf: 'flex-start' },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  disabled: { opacity: 0.35 },
  gradientBase: { backgroundColor: colors.action },
  pill: { borderRadius: radius.pill },
  smLabel: { fontSize: 15, lineHeight: 20 },
}));
