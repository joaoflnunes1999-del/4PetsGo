import { View } from 'react-native';

import { colors, themedStyles } from '@/theme';

import { Icon } from './Icon';

type Props = { checked: boolean; shape?: 'rounded' | 'circle' };

/** The box of a checkbox row (the row itself is the Tappable). CheckMark.web.tsx draws it with Liquid Glass UI on the web beta. */
export function CheckMark({ checked, shape = 'rounded' }: Props) {
  if (shape === 'circle') return <Icon name={checked ? 'check-circle' : 'circle'} size={18} color={checked ? 'primary' : 'textSubtle'} />;
  return <View style={[styles.check, checked ? styles.checkOn : null]}>{checked ? <Icon name="check" size={14} color="textInverse" /> : null}</View>;
}

const styles = themedStyles(() => ({
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.primary },
}));
