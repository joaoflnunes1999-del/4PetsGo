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

/**
 * A signed-in account that has no 4PetsGo profile on the server yet: may this device give it the profile, pets and
 * photos it holds? Only when they were typed in THIS e-mail sign-up, for THIS address (the form comes before the
 * account exists, then the address is confirmed). With Google or Apple, the forms come after the sign-in, so
 * nothing on the device belongs to the new account. Anything else is what an earlier (possibly deleted) account
 * left on the device: never sent, the device starts from zero (founder's bug report, 02/12/2026: after deleting
 * the account and signing in again with the same Google account, the pets came back). Pure, tested.
 */
export function localDataBelongsTo(input: { authPending?: { email: string } }, email: string | undefined): boolean {
  const pending = input.authPending?.email?.trim().toLowerCase();
  return !!pending && pending === (email ?? '').trim().toLowerCase();
}

/** The account named by a saved copy of the app's data (another tab wrote it): who is signed in, with which profile. */
export function savedIdentity(raw: string | null): string {
  if (!raw) return '';
  try {
    const st = (JSON.parse(raw) as { state?: Record<string, unknown> }).state ?? {};
    const sync = st.sync as { uid?: string } | undefined;
    const owner = st.owner as { id?: string } | undefined;
    const sitter = st.mySitter as { id?: string } | undefined;
    return [sync?.uid ?? '', String(st.role ?? ''), owner?.id ?? '', sitter?.id ?? ''].join('|');
  } catch {
    return '';
  }
}
