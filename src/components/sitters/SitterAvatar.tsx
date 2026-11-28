import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import type { SitterProfile } from '@/domain/types';
import { DEMO_SITTER_PHOTOS } from '@/features/sitters/demoSitterPhotos';
import { palette } from '@/theme';

/** Initials avatars stay within the brand palette (terracotta dominant, other tones for variety). */
const TONES = [
  [palette.forest[100], palette.forest[700]],
  [palette.terracotta[100], palette.terracotta[700]],
  [palette.gold[100], palette.gold[700]],
  [palette.sand[300], palette.charcoal[900]],
] as const;

export function SitterAvatar({ sitter, size }: { sitter: SitterProfile; size: number }) {
  const source = sitter.photoUri ? { uri: sitter.photoUri } : DEMO_SITTER_PHOTOS[sitter.id];
  if (source) {
    return (
      <Image
        source={source}
        style={[styles.photo, { width: size, height: size, borderRadius: size / 2 }]}
        contentFit="cover"
        accessibilityLabel={`Photo de ${sitter.firstName}`}
      />
    );
  }
  const [bg, fg] = TONES[sitter.avatarSeed % TONES.length];
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Text variant="displayS" style={{ color: fg, fontSize: size * 0.42, lineHeight: size * 0.5 }}>
        {sitter.firstName.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  photo: { backgroundColor: palette.sand[300] },
});
