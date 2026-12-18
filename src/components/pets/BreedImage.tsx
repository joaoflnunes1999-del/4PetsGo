import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui';
import type { Species } from '@/domain/types';
import { getBreed } from '@/features/pets/breeds';
import { colors, motion, themedStyles } from '@/theme';
import { useT } from '@/i18n';
import { SPECIES_INFO } from '@/features/pets/species';

type Props = { breedId: string; species: Species; size: number; rounded?: number };

/**
 * Breed library image on pure white, 1:1. Until licensed studio photos are added to the
 * breed library, a consistent generic dog/cat visual is shown (PRD §3.2 fallback).
 */
export function BreedImage({ breedId, species, size, rounded = 0 }: Props) {
  const t = useT();
  const breed = getBreed(breedId);
  if (breed.image) {
    return (
      <Image
            transition={motion.imageFade}
        source={breed.image}
        style={{ width: size, height: size, borderRadius: rounded, backgroundColor: colors.photoBackdrop }}
        contentFit="contain"
        accessibilityLabel={breed.name}
      />
    );
  }
  return (
    <View
      accessibilityLabel={t(SPECIES_INFO[species].generic)}
      style={[styles.generic, { width: size, height: size, borderRadius: rounded }]}>
      <Icon name={SPECIES_INFO[species].icon} size={size * 0.56} color="primary" />
    </View>
  );
}

const styles = themedStyles(() => ({
  generic: {
    backgroundColor: colors.photoBackdrop,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
}));
