import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import type { SitterProfile } from '@/domain/types';
import { DEMO_SITTER_PHOTOS } from '@/features/sitters/demoSitterPhotos';
import { palette, motion } from '@/theme';

/** Initials avatars (when there is no photo) stay within the brand palette. */
const TONES = [
  [palette.green[50], palette.green[700]],
  [palette.ink[100], palette.ink[900]],
  [palette.gold[100], palette.gold[700]],
] as const;

export function SitterAvatar({ sitter, size }: { sitter: SitterProfile; size: number }) {
  const source = sitter.photoUri ? { uri: sitter.photoUri } : DEMO_SITTER_PHOTOS[sitter.id];
  if (source) {
    return (
      <Image
            transition={motion.imageFade}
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
  photo: { backgroundColor: palette.ink[100] },
});
