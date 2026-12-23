import { createContext, useContext } from 'react';
import { ActivityIndicator, StyleSheet, View, type GestureResponderEvent, type ViewStyle } from 'react-native';

import { GlassButton } from '@/components/liquid-glass';
import { useT } from '@/i18n';
import { useDelayedFlag } from '@/lib/useDelayedFlag';
import { colors } from '@/theme';

import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'ghost' | 'accent' | 'danger' | 'warm' | 'gold';

/** Same contract as Button.tsx (sign-up frames turn their primary buttons gold). */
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

/** Tinted glass takes the button's own background colour; clear glass bends the page behind it. */
const look = (): Record<Variant, { tint?: string; fg: keyof typeof colors }> => ({
  primary: { tint: colors.action, fg: 'textInverse' },
  warm: { tint: colors.mapAction, fg: 'textInverse' },
  gold: { tint: colors.accent, fg: 'onGold' },
  accent: { tint: colors.accent, fg: 'onAccent' },
  danger: { tint: colors.dangerSoft, fg: 'danger' },
  secondary: { fg: 'text' },
  ghost: { fg: 'primary' },
});

/**
 * Web beta (founder's request of 23/12/2026): the app's button drawn by Liquid Glass UI's GlassButton
 * (liquidglass.onemorethink.dev, WebGL2, copied verbatim in components/liquid-glass). Same props and behaviour as the
 * native Button; the iPhone never loads this file.
 */
export function Button({ label, onPress, variant: asked = 'primary', size = 'md', icon, disabled, loading, fullWidth = true, style, testID, accessibilityHint }: Props) {
  const t = useT();
  const primaryAs = useContext(PrimaryVariantContext);
  const variant: Variant = asked === 'primary' ? primaryAs : asked;
  const v = look()[variant];
  const slow = useDelayedFlag(!!loading);
  const inactive = !!(disabled || loading);
  const fg = colors[v.fg];
  const { backgroundColor: _bg, ...outer } = StyleSheet.flatten(style) ?? {};
  return (
    <View style={[fullWidth ? styles.full : styles.auto, outer]}>
      <GlassButton
        material={v.tint ? 'tinted' : 'clear'}
        size={size === 'sm' ? 'md' : 'lg'}
        disabled={inactive}
        aria-busy={!!loading}
        aria-label={t(label)}
        aria-description={accessibilityHint ? t(accessibilityHint) : undefined}
        data-testid={testID}
        onClick={() => onPress()}
        iconPosition="start"
        icon={icon && !slow ? <Icon name={icon} size={size === 'sm' ? 16 : 18} color={v.fg} /> : undefined}
        className={`${fullWidth ? 'w-full' : ''} ${size === 'sm' ? 'h-11 text-[15px]' : 'h-[52px] text-[17px]'}`}
        style={{ backgroundColor: v.tint, color: fg, fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', letterSpacing: '-0.2px' }}>
        {slow ? <ActivityIndicator color={fg} /> : t(label)}
      </GlassButton>
    </View>
  );
}

const styles = StyleSheet.create({
  full: { alignSelf: 'stretch' },
  auto: { alignSelf: 'flex-start' },
});
