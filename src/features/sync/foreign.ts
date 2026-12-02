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
 * photos it holds? Only when they were made for it: typed in THIS e-mail sign-up for THIS address (the form comes
 * before the account exists), or made in this account's own session (Google or Apple: sign-in first, then the
 * forms; `profileFor`). Anything else is what an earlier, possibly deleted, account left on the device, or what an
 * old version of the app (a tab left open) wrote back: never sent, the device starts from zero (founder's bug
 * report, 02/12/2026: after deleting the account and signing in again with Google, the pets came back). Pure, tested.
 */
export function localDataBelongsTo(input: { authPending?: { email: string }; profileFor?: string }, uid: string, email: string | undefined): boolean {
  if (input.profileFor === uid) return true;
  const pending = input.authPending?.email?.trim().toLowerCase();
  return !!pending && pending === (email ?? '').trim().toLowerCase();
}

/** The device already knows this account's profile is on the server (it was loaded from there, or sent there). */
export function profileOnServer(input: { sync?: Sync }, uid: string): boolean {
  return input.sync?.uid === uid && !!input.sync.hashes.profile;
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

/**
 * What a tab does when another tab rewrote the saved data (founder's report, 02/12/2026: the site flashed white,
 * reloading several times in a row: an old tab kept rewriting an obsolete account and this tab reloaded each time).
 *  * same account → re-read the saved data, no reload;
 *  * the saved data is the account really signed in now (sign-out, deletion, other account in the other tab) →
 *    reload, at most once every 10 seconds;
 *  * anything else (an old tab writing an obsolete account) → keep this tab and write its own state back.
 */
export function tabAction(savedRaw: string | null, mine: string, signedInUid: string | undefined, lastReloadAt: number, now: number): 'rehydrate' | 'reload' | 'reassert' {
  const saved = savedIdentity(savedRaw);
  if (saved === mine) return 'rehydrate';
  const savedUid = saved.split('|')[0] || undefined;
  if (savedUid !== signedInUid) return 'reassert';
  return now - lastReloadAt < 10_000 ? 'rehydrate' : 'reload';
}
