import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, StyleSheet, View, type GestureResponderEvent, type ViewStyle } from 'react-native';

import { useDelayedFlag } from '@/lib/useDelayedFlag';
import { colors, glass, gradients, radius, shadow, spacing, themedStyles } from '@/theme';

import { useConcentricRadius } from './Concentric';
import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { Tappable } from './Tappable';
import { useMissingNudge } from './RevealTarget';

type Variant = 'primary' | 'secondary' | 'outline' | 'soft' | 'ghost' | 'accent' | 'danger' | 'warm' | 'gold';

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
  /**
   * What still blocks this button, with the field to show (founder's request of 01/01/2027). The button looks
   * inactive but answers: each press vibrates, then the field turns red, shakes and comes into view.
   */
  missing?: readonly [text: string, field?: string] | null;
  /** Pressed with `missing`, after the nudge (e.g. go back to the step of the field). */
  onMissing?: () => void;
};

const variants = (): Record<Variant, { bg: string; bgPressed: string; fg: keyof typeof colors; border?: string }> => ({
  primary: { bg: colors.action, bgPressed: colors.actionPressed, fg: 'textInverse' },
  accent: { bg: colors.accent, bgPressed: colors.accentStrong, fg: 'onAccent' },
  secondary: { bg: glass.quiet, bgPressed: glass.quietPressed, fg: 'text' },
  /** White with a hairline (« Continuer avec Google »). */
  outline: { bg: colors.surface, bgPressed: colors.surfaceMuted, fg: 'text', border: colors.border },
  /** Light terracotta glass (tone E, 30/12/2026): the secondary actions next to a terracotta one (« Créer un compte »). */
  soft: { bg: colors.actionSoft, bgPressed: colors.actionSoft, fg: 'actionSoftText', border: colors.actionSoftBorder },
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
  variant = 'primary',
  size = 'md',
  icon,
  disabled,
  loading,
  fullWidth = true,
  style,
  testID,
  accessibilityHint,
  missing,
  onMissing,
}: Props) {
  const nudge = useMissingNudge(missing?.[1]);
  const v = variants()[variant];
  // Concentric corners inside a Card or a Sheet (the capsule of the small size keeps its shape).
  const corner = { borderRadius: useConcentricRadius(radius.md) };
  // UX law 9: a quick answer (< 400 ms) never flashes a spinner; the label stays until the wait gets long.
  const slow = useDelayedFlag(!!loading);
  const inactive = disabled || loading;
  const blocked = !inactive && !!missing;
  const looksOff = inactive || blocked;
  // The primary action is the terracotta gradient with a soft glow.
  const gradient = variant === 'primary' || variant === 'warm' || variant === 'gold';
  const fillShape = [corner, size === 'sm' ? styles.pill : null, style?.borderRadius !== undefined ? { borderRadius: style.borderRadius } : null];
  return (
    <Tappable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={blocked ? 'Affiche ce qui manque' : accessibilityHint}
      accessibilityState={{ disabled: !!looksOff, busy: !!loading }}
      // Web: the browser only knows real disabled buttons; a blocked one says so here (and in its hint).
      {...({ dataSet: blocked ? { missing: 'true' } : undefined } as object)}
      disabled={!!inactive}
      haptic={blocked ? undefined : gradient ? 'light' : 'selection'}
      glass
      onPress={
        blocked && missing
          ? () => {
              nudge(missing[0], missing[1]);
              onMissing?.();
            }
          : onPress
      }
      style={({ pressed }) => [
        styles.base,
        corner,
        size === 'sm' ? styles.sm : styles.md,
        gradient ? [styles.gradientBase, looksOff ? null : shadow.action] : variant === 'secondary' ? null : { backgroundColor: pressed ? v.bgPressed : v.bg },
        gradient || variant === 'ghost' || variant === 'secondary' || variant === 'outline' || variant === 'soft' ? null : { boxShadow: variant === 'accent' ? glass.tintedRim : glass.rim },
        v.border ? { borderWidth: 1, borderColor: v.border } : null,
        fullWidth ? styles.full : styles.auto,
        looksOff ? styles.disabled : null,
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
