import { View } from 'react-native';

import { Icon } from '@/components/ui';
import { colors, themedStyles } from '@/theme';

/** Teardrop map pin with a white paw (founder's mock-up). Selected pin turns terracotta and grows. */
export function PawPin({ selected }: { selected?: boolean }) {
  const size = selected ? 46 : 40;
  const bg = selected ? colors.mapPinSelected : colors.mapPin;
  return (
    <View style={styles.wrap}>
      <View style={[styles.head, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
        <Icon name="mci:paw" size={size * 0.52} color={colors.textInverse} />
      </View>
      <View style={[styles.tip, { borderTopColor: bg }]} />
    </View>
  );
}

/** "You are here" dot. */
export function MeDot() {
  return (
    <View style={styles.meHalo}>
      <View style={styles.me} />
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { alignItems: 'center' },
  head: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.textInverse,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  tip: {
    width: 0,
    height: 0,
    marginTop: -2,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  meHalo: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(47,128,237,0.2)', alignItems: 'center', justifyContent: 'center' },
  me: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.meDot, borderWidth: 2, borderColor: colors.textInverse },
}));
