import { View } from 'react-native';

import { GlassButton } from '@/components/liquid-glass';
import { useT } from '@/i18n';
import { colors, radius, themedStyles } from '@/theme';

import { Icon, type IconName } from './Icon';

type Props = { icon: IconName; accessibilityLabel: string; onPress: () => void; dot?: boolean; testID?: string; color?: keyof typeof colors; surface?: string };

/** Web beta (23/12/2026): the round header button drawn by Liquid Glass UI's GlassButton. Same props as IconButton.tsx. */
export function IconButton({ icon, accessibilityLabel, onPress, dot, testID, color }: Props) {
  const t = useT();
  return (
    <View style={styles.wrap}>
      <GlassButton aria-label={t(accessibilityLabel)} data-testid={testID} onClick={() => onPress()} className="size-11 !px-0" style={{ color: colors[color ?? 'text'] }}>
        <Icon name={icon} size={20} color={color} />
      </GlassButton>
      {dot ? <View style={styles.dot} pointerEvents="none" /> : null}
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { width: 44, height: 44 },
  dot: { position: 'absolute', top: 10, right: 11, width: 9, height: 9, borderRadius: radius.pill, backgroundColor: colors.favorite, borderWidth: 1.5, borderColor: colors.surface },
}));
