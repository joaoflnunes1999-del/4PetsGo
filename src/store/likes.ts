/**
 * Likes on pet photos (founder's request, 02/12/2026) and on Pet Sitters Pro photos (08/12/2026). Server only: likes need a signed-in member.
 * Local ids of this device's pets and photos map to their server ids (`sync.remoteIds`).
 */
import { isUuid } from '@/features/sync/rows';
import { isSupabaseConfigured } from '@/lib/supabase';
import { setPhotoLike } from '@/lib/remote';

import { useAppStore } from './useAppStore';

/** Server id of a pet or photo of this device (or the id itself when it already is one). */
export function remoteIdOf(localId: string): string | undefined {
  return isUuid(localId) ? localId : useAppStore.getState().sync?.remoteIds[localId];
}

/** This device's id of a pet known by its server id (e.g. the pet named in a like). */
export function localIdOf(remoteId: string): string {
  const ids = useAppStore.getState().sync?.remoteIds ?? {};
  return Object.keys(ids).find((k) => ids[k] === remoteId) ?? remoteId;
}

/** Likes exist only with a real account (the demo has no other members). */
export const likesAvailable = () => isSupabaseConfigured && !!useAppStore.getState().sync?.uid;

export async function toggleLike(photoId: string, liked: boolean, on: 'pet' | 'showcase' = 'pet'): Promise<{ ok: true } | { ok: false; error: string }> {
  const uid = useAppStore.getState().sync?.uid;
  if (!uid) return { ok: false, error: 'Connectez-vous pour continuer.' };
  try {
    await setPhotoLike(photoId, uid, liked, on);
    return { ok: true };
  } catch {
    return { ok: false, error: 'Le service est momentanément indisponible. Réessayez dans un instant.' };
  }
}
