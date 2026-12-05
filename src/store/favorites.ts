import { haptic } from '@/lib/haptics';

import { useAppStore } from './useAppStore';

/**
 * A heart tapped on a Pet Sitter (UX review, rule 11): the favourite changes at once (it lives on this device),
 * with a light tick on the iPhone when it is added, as a like on Instagram.
 */
export function toggleFavorite(sitterId: string): void {
  const adding = !useAppStore.getState().favoriteSitterIds?.includes(sitterId);
  useAppStore.getState().toggleFavoriteSitter(sitterId);
  haptic(adding ? 'light' : 'selection');
}
