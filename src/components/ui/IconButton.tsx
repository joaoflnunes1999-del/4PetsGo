import { View } from 'react-native';

import { colors, radius, shadow, themedStyles } from '@/theme';

import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';
import { Tappable } from './Tappable';

type Props = { icon: IconName; accessibilityLabel: string; onPress: () => void; dot?: boolean; testID?: string; color?: keyof typeof colors; surface?: string };

/** Round glass header button (home and profile corners), with an optional terracotta dot. `surface`: another tint (Owner home). */
export function IconButton({ icon, accessibilityLabel, onPress, dot, testID, color, surface }: Props) {
  return (
    <Tappable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={styles.button} testID={testID} glass>
      <Glass radius={radius.pill} fill={surface} interactive />
      <Icon name={icon} size={20} color={color} />
      {dot ? <View style={styles.dot} /> : null}
    </Tappable>
  );
}

const styles = themedStyles(() => ({
  button: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.floating,
    shadowOpacity: 0.06,
  },
  dot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 9,
    height: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.favorite,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
}));
