import { RevealImage } from '@/components/ui';
import type { PetProfile } from '@/domain/types';
import { useAppStore } from '@/store/useAppStore';

import { BreedImage } from './BreedImage';
import { useT } from '@/i18n';

type Props = { pet: PetProfile; size: number; rounded?: number };

/** Main photo if one is set, otherwise the breed library image. */
export function PetAvatar({ pet, size, rounded }: Props) {
  const t = useT();
  const photo = useAppStore((s) => (pet.mainPhotoId ? s.photos.find((p) => p.id === pet.mainPhotoId) : undefined));
  const r = rounded ?? size / 2;
  if (photo) {
    return (
      <RevealImage source={{ uri: photo.uri }} style={{ width: size, height: size, borderRadius: r }} contentFit="cover" accessibilityLabel={t('Photo de {0}').replace('{0}', pet.name)} />
    );
  }
  return <BreedImage breedId={pet.breedId} species={pet.species} size={size} rounded={r} />;
}
