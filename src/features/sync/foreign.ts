/**
 * Data of another account never reaches a new one (founder's bug report, 02/12/2026: after deleting an account
 * and signing up again, the old pets came back). The device kept what was linked to the previous account (an
 * open tab can even write it back) and the new, empty account received it as "created on this device".
 * Rule: when the device's data is linked to a different account, everything that came from or went to that
 * account is dropped; only what was created since (never synced, e.g. during this sign-up) is kept. Pure, tested.
 */
import type { PetPhoto, PetProfile } from '@/domain/types';

import { isUuid } from './rows';

type Sync = { uid: string; hashes: Record<string, string>; remoteIds: Record<string, string> } | undefined;

export function dropForeignData(input: { sync?: Sync; pets: PetProfile[]; photos: PetPhoto[] }, uid: string) {
  const foreign = !!input.sync && input.sync.uid !== uid;
  if (!foreign) return { foreign: false, pets: input.pets, photos: input.photos };
  const ids = input.sync!.remoteIds;
  const synced = (id: string) => isUuid(id) || !!ids[id];
  const pets = input.pets.filter((p) => !synced(p.id));
  const kept = new Set(pets.map((p) => p.id));
  const photos = input.photos.filter((ph) => kept.has(ph.petId) && !synced(ph.id) && !ph.remotePath);
  return { foreign: true, pets, photos };
}
