import { isClubActive } from '@/features/club/club';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import type { OwnerProfile } from '@/domain/types';
import { clubBadgePlacement } from '@/features/owners/crown';
import { colors, gradients, motion } from '@/theme';

type Props = { owner: Pick<OwnerProfile, 'firstName' | 'ownerClub' | 'clubUntil'> & { photoUri?: string }; size: number };

/**
 * Circular owner photo (initials until a photo exists). Owner Club members get the premium skin (founder's choice
 * of 06/12/2026, like the Pro seal): a thin gold ring around the photo and a round gold medal with a white crown on
 * the top-right rim. The layout box stays the photo's size; the ring and the medal sit around it.
 */
export function OwnerAvatar({ owner, size }: Props) {
  const member = isClubActive(owner);
  const b = member ? clubBadgePlacement(size) : undefined;
  return (
    <View style={{ width: size, height: size }} accessibilityLabel={member ? `${owner.firstName}, membre Owner Club` : owner.firstName}>
      {b ? (
        <LinearGradient
          colors={gradients.gold}
          start={{ x: 0.15, y: 0.9 }}
          end={{ x: 0.85, y: 0.1 }}
          pointerEvents="none"
          testID="owner-club-ring"
          style={[
            styles.ring,
            { top: -(b.ring + b.gap), left: -(b.ring + b.gap), width: size + 2 * (b.ring + b.gap), height: size + 2 * (b.ring + b.gap), borderRadius: size },
          ]}>
          <View style={{ width: size + 2 * b.gap, height: size + 2 * b.gap, borderRadius: size, backgroundColor: colors.surface }} />
        </LinearGradient>
      ) : null}
      {owner.photoUri ? (
        <Image transition={motion.imageFade} source={{ uri: owner.photoUri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
      ) : (
        <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
          <Text variant="displayS" color="primary" style={{ fontSize: size * 0.42, lineHeight: size * 0.5 }}>
            {owner.firstName.charAt(0).toUpperCase()}
          </Text>
        </View>
      )}
      {b ? (
        <LinearGradient
          colors={gradients.gold}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          pointerEvents="none"
          testID="owner-club-crown"
          style={[
            styles.medal,
            { left: b.medalLeft, top: b.medalTop, width: b.medal, height: b.medal, borderRadius: b.medal / 2, borderWidth: b.medalBorder },
          ]}>
          <Icon name="mci:crown" size={b.crownSize} color="textInverse" />
        </LinearGradient>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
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
});
