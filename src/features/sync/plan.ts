/**
 * What must be sent to Supabase so the server matches this device (pure, tested).
 * Each synced row leaves a hash in `hashes` ('profile', 'sitter', 'personal', 'avatar', 'pet:<id>', 'care:<id>',
 * 'photo:<id>'): an unchanged row is never sent again, and a hash whose object disappeared becomes a delete.
 */
import { addressRow, type AddressRow, type MemberAddress } from '@/features/address/memberAddress';
import { thumbPathOf } from '@/features/media/resize';
import type { OwnerProfile, PersonalDetails, PetPhoto, PetProfile, Role, SitterProfile } from '@/domain/types';

import {
  isUuid,
  personalRow,
  petCareRow,
  petRow,
  photoRow,
  profileRow,
  serviceRows,
  sitterRow,
  stableHash,
  type PersonalRow,
  type PetCareRow,
  type PetRow,
  type PhotoRow,
  type ProfileRow,
  type ServiceRow,
  type SitterRow,
} from './rows';

export type SyncOp =
  | { kind: 'profile'; key: 'profile'; hash: string; row: ProfileRow; insert: boolean }
  | { kind: 'sitter'; key: 'sitter'; hash: string; row: SitterRow; services: ServiceRow[] }
  | { kind: 'personal'; key: 'personal'; hash: string; row: PersonalRow }
  /** The Owner's approximate zone for the feed (07/12/2026): rounded to 0.01°, `row: null` removes it. */
  | { kind: 'area'; key: 'area'; hash: string; row: AreaRow | null }
  /** The member's exact address, private (09/12/2026). */
  | { kind: 'address'; key: 'address'; hash: string; row: AddressRow }
  | { kind: 'avatar'; key: 'avatar'; hash: string; uri: string }
  | { kind: 'pet'; key: string; hash: string; row: PetRow }
  | { kind: 'care'; key: string; hash: string; row: PetCareRow }
  | { kind: 'photo'; key: string; hash: string; row: PhotoRow; uri: string; upload: boolean }
  | { kind: 'deletePet'; key: string; remoteId: string }
  | { kind: 'deletePhoto'; key: string; remoteId: string; path: string };

export type SyncInput = {
  uid: string;
  role?: Role;
  owner?: OwnerProfile;
  mySitter?: SitterProfile;
  personal?: PersonalDetails;
  address?: MemberAddress;
  pets: PetProfile[];
  photos: (PetPhoto & { remotePath?: string })[];
  hashes: Record<string, string>;
  remoteIds: Record<string, string>;
  /** The app language (sent with the profile). */
  language?: string;
  /** Day, night or automatic (sent with the profile). */
  theme?: string;
};

export type SyncPlan = { ops: SyncOp[]; remoteIds: Record<string, string> };

export function planSync(input: SyncInput, newUuid: () => string): SyncPlan {
  const { uid, role, owner, mySitter, personal, hashes } = input;
  const remoteIds = { ...input.remoteIds };
  const rid = (localId: string) => {
    if (isUuid(localId)) return localId;
    remoteIds[localId] ??= newUuid();
    return remoteIds[localId];
  };
  const ops: SyncOp[] = [];
  const person = role === 'sitter' ? mySitter : role === 'owner' ? owner : undefined;
  if (!role || !person) return { ops, remoteIds };

  // 1. The profile comes first: every other row points to it.
  const profile = profileRow(uid, role, person, input.language, input.theme);
  const profileHash = stableHash({ ...profile, handle: undefined });
  if (hashes.profile !== profileHash) ops.push({ kind: 'profile', key: 'profile', hash: profileHash, row: profile, insert: !hashes.profile });
  const profileReady = !!hashes.profile;
  if (!profileReady) return { ops, remoteIds };

  if (role === 'sitter' && mySitter) {
    const row = sitterRow(uid, mySitter);
    const services = serviceRows(uid, mySitter.services);
    const hash = stableHash({ row, services });
    if (hashes.sitter !== hash) ops.push({ kind: 'sitter', key: 'sitter', hash, row, services });
  }
  if (personal) {
    const row = personalRow(uid, personal);
    const hash = stableHash(row);
    if (hashes.personal !== hash) ops.push({ kind: 'personal', key: 'personal', hash, row });
  }
  if (input.address) {
    const row = addressRow(uid, input.address);
    const hash = stableHash(row);
    if (hashes.address !== hash) ops.push({ kind: 'address', key: 'address', hash, row });
  }
  // The Owner's zone for the photo feed (Pet Sitters already have their public area): only a rounded point leaves.
  if (role === 'owner') {
    const loc = owner?.location;
    const row = loc ? areaRow(uid, loc) : null;
    const hash = row ? stableHash(row) : '';
    if ((hashes.area ?? '') !== hash) ops.push({ kind: 'area', key: 'area', hash, row });
  }
  const photoUri = person.photoUri;
  // A photo that came from our server (signed Storage URL) is already there; a Google photo is copied once.
  if (photoUri && !photoUri.includes('/storage/v1/object/') && hashes.avatar !== photoUri) ops.push({ kind: 'avatar', key: 'avatar', hash: photoUri, uri: photoUri });

  // 2. Pets (owners only), their care sheet, then their photos.
  const pets = role === 'owner' ? input.pets : [];
  const petIds = new Set(pets.map((p) => p.id));
  for (const pet of pets) {
    const petRemote = rid(pet.id);
    const main = pet.mainPhotoId && hashes[`photo:${pet.mainPhotoId}`] ? rid(pet.mainPhotoId) : undefined;
    const row = petRow(uid, petRemote, pet, main);
    const hash = stableHash(row);
    if (hashes[`pet:${pet.id}`] !== hash) ops.push({ kind: 'pet', key: `pet:${pet.id}`, hash, row });
    if (!hashes[`pet:${pet.id}`]) continue; // care and photos once the pet exists on the server
    const care = petCareRow(petRemote, pet);
    const careHash = stableHash(care);
    if (hashes[`care:${pet.id}`] !== careHash) ops.push({ kind: 'care', key: `care:${pet.id}`, hash: careHash, row: care });
  }
  const photoIds = new Set<string>();
  for (const ph of input.photos) {
    if (!petIds.has(ph.petId)) continue;
    photoIds.add(ph.id);
    if (!hashes[`pet:${ph.petId}`]) continue;
    let row = photoRow(uid, rid(ph.id), rid(ph.petId), ph);
    let hash = stableHash(row);
    const known = hashes[`photo:${ph.id}`];
    // A photo taken on this device gets a light thumbnail next to it (07/12/2026); one sent before that keeps its
    // fingerprint and is never sent again for it.
    if (!ph.remotePath && !row.thumb_path && known !== hash) {
      row = { ...row, thumb_path: thumbPathOf(row.storage_path) };
      hash = stableHash(row);
    }
    if (known !== hash) ops.push({ kind: 'photo', key: `photo:${ph.id}`, hash, row, uri: ph.uri, upload: !known && !ph.remotePath });
  }

  // 3. What was deleted on this device (photos before pets; the database cascades anyway).
  for (const key of Object.keys(hashes)) {
    const [kind, id] = key.split(':');
    if (kind === 'photo' && !photoIds.has(id)) {
      const parsed = JSON.parse(hashes[key]) as { storage_path?: string };
      ops.push({ kind: 'deletePhoto', key, remoteId: rid(id), path: parsed.storage_path ?? '' });
    }
  }
  for (const key of Object.keys(hashes)) {
    const [kind, id] = key.split(':');
    if (kind === 'pet' && !petIds.has(id)) ops.push({ kind: 'deletePet', key, remoteId: rid(id) });
  }
  return { ops, remoteIds };
}

/**
 * Hashes as if every row of `input` were already on the server: used right after loading an account from the
 * server, so nothing is sent back.
 */
export function settledHashes(input: SyncInput, newUuid: () => string): Record<string, string> {
  const hashes = { ...input.hashes };
  for (let pass = 0; pass < 6; pass++) {
    const { ops } = planSync({ ...input, hashes }, newUuid);
    // The zone lives only on the device until it is sent: never settled without being sent.
    const writes = ops.filter((o) => o.kind !== 'deletePet' && o.kind !== 'deletePhoto' && o.kind !== 'avatar' && o.kind !== 'area');
    if (!writes.length) break;
    for (const op of writes) hashes[op.key] = op.hash;
  }
  return hashes;
}

export type AreaRow = { member_id: string; lat: number; lng: number };

/** The zone sent for the feed: the position rounded to 0.01° (about 1 km); the server rounds it again. */
export function areaRow(uid: string, at: { lat: number; lng: number }): AreaRow {
  const r = (x: number) => Math.round(x * 100) / 100;
  return { member_id: uid, lat: r(at.lat), lng: r(at.lng) };
}
