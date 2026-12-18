import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/ui';
import { clubBadgePlacement } from '@/features/owners/crown';
import { colors, gradients, themedStyles } from '@/theme';

/**
 * The Owner Club skin around a round photo (founder's choice of 06/12/2026): a thin gold ring and a gold medal with a
 * white crown on the top-right rim. Also worn by a member's pets in the feed, the stories and the pet's profile
 * (founder's request of 07/12/2026). The box keeps the photo's size; ring and medal sit around it.
 */
export function ClubSkin({ size, member, children, testID }: { size: number; member: boolean; children: ReactNode; testID?: string }) {
  if (!member) return <>{children}</>;
  const b = clubBadgePlacement(size);
  return (
    <View style={{ width: size, height: size }} testID={testID}>
      <LinearGradient
        colors={gradients.gold}
        start={{ x: 0.15, y: 0.9 }}
        end={{ x: 0.85, y: 0.1 }}
        pointerEvents="none"
        style={[styles.ring, { top: -(b.ring + b.gap), left: -(b.ring + b.gap), width: size + 2 * (b.ring + b.gap), height: size + 2 * (b.ring + b.gap), borderRadius: size }]}>
        <View style={{ width: size + 2 * b.gap, height: size + 2 * b.gap, borderRadius: size, backgroundColor: colors.surface }} />
      </LinearGradient>
      {children}
      <LinearGradient
        colors={gradients.gold}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
        pointerEvents="none"
        accessibilityLabel="Owner Club"
        style={[styles.medal, { left: b.medalLeft, top: b.medalTop, width: b.medal, height: b.medal, borderRadius: b.medal / 2, borderWidth: b.medalBorder }]}>
        <Icon name="mci:crown" size={b.crownSize} color="textInverse" />
      </LinearGradient>
    </View>
  );
}

const styles = themedStyles(() => ({
  ring: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  medal: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: colors.surface,
    shadowColor: colors.accentStrong,
    shadowOpacity: 0.35,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
}));
