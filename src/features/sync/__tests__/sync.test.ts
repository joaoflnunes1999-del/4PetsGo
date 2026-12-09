import type { OwnerProfile, PetPhoto, PetProfile } from '@/domain/types';
import { planSync, settledHashes, type SyncInput } from '../plan';
import { isUuid, petFromRows, petRow, stableHash, toRadius } from '../rows';

const UID = '11111111-1111-4111-8111-111111111111';
let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

const owner: OwnerProfile = { id: 'owner_x', firstName: 'Julie', handle: 'Julie41', cityId: 'paris' };
const pet: PetProfile = {
  id: 'pet_a',
  ownerId: 'owner_x',
  name: 'Pistache',
  species: 'dog',
  breedId: 'labrador',
  estimatedAgeYears: 3,
  weightKg: 28,
  personality: { traits: ['calme'] },
  routine: {},
  care: { medications: [] },
  createdAt: '2026-12-01T10:00:00.000Z',
};
const photo: PetPhoto = { id: 'ph_1', petId: 'pet_a', uri: 'file:///p.jpg', createdAt: '2026-12-01T10:00:00.000Z' };

const base = (over: Partial<SyncInput> = {}): SyncInput => ({ uid: UID, role: 'owner', owner, pets: [pet], photos: [photo], hashes: {}, remoteIds: {}, ...over });

/** Runs the plan as if every op succeeded, like the executor does, until nothing is left. */
function settle(input: SyncInput) {
  const hashes = { ...input.hashes };
  let remoteIds = input.remoteIds;
  const sent: string[] = [];
  for (let i = 0; i < 6; i++) {
    const plan = planSync({ ...input, hashes, remoteIds }, uuid);
    remoteIds = plan.remoteIds;
    if (!plan.ops.length) break;
    for (const op of plan.ops) {
      sent.push(op.kind);
      if (op.kind === 'deletePet' || op.kind === 'deletePhoto') delete hashes[op.key];
      else hashes[op.key] = op.kind === 'photo' ? stableHash(op.row) : op.hash;
    }
  }
  return { hashes, remoteIds, sent };
}

describe('account sync plan', () => {
  it('sends the profile first, then the pet, its care sheet and photo, then the main photo link', () => {
    const first = planSync(base(), uuid);
    expect(first.ops.map((o) => o.kind)).toEqual(['profile']);
    const done = settle(base({ pets: [{ ...pet, mainPhotoId: 'ph_1' }] }));
    expect(done.sent).toEqual(['profile', 'pet', 'care', 'photo', 'pet']);
    expect(Object.values(done.remoteIds).every(isUuid)).toBe(true);
  });

  it('sends nothing when nothing changed, and only the changed pet otherwise', () => {
    const done = settle(base());
    expect(planSync(base({ hashes: done.hashes, remoteIds: done.remoteIds }), uuid).ops).toEqual([]);
    const renamed = planSync(base({ pets: [{ ...pet, name: 'Pistou' }], hashes: done.hashes, remoteIds: done.remoteIds }), uuid);
    expect(renamed.ops.map((o) => o.kind)).toEqual(['pet']);
  });

  it('turns a pet removed on the device into deletes (photo, then pet)', () => {
    const done = settle(base());
    const plan = planSync(base({ pets: [], photos: [], hashes: done.hashes, remoteIds: done.remoteIds }), uuid);
    expect(plan.ops.map((o) => o.kind)).toEqual(['deletePhoto', 'deletePet']);
    const del = plan.ops[0];
    expect(del.kind === 'deletePhoto' && del.path).toMatch(new RegExp(`^${UID}/.+/.+\\.jpg$`));
  });

  it('never uploads again a photo that came from the server', () => {
    const done = settle(base({ photos: [] }));
    const fromServer = { ...photo, id: uuid(), uri: 'https://x/signed', remotePath: 'a/b/c.jpg' };
    const plan = planSync(base({ photos: [fromServer], hashes: done.hashes, remoteIds: done.remoteIds }), uuid);
    const op = plan.ops.find((o) => o.kind === 'photo');
    expect(op && op.kind === 'photo' && op.upload).toBe(false);
  });

  it('an account loaded from the server is not sent back', () => {
    const id = uuid();
    const loaded = base({ owner: { ...owner, id: UID }, pets: [{ ...pet, id, mainPhotoId: undefined }], photos: [{ ...photo, id: uuid(), petId: id, remotePath: 'x.jpg', uri: 'https://s' }] });
    const hashes = settledHashes(loaded, uuid);
    expect(planSync({ ...loaded, hashes }, uuid).ops).toEqual([]);
  });

  it('the Owner zone for the feed leaves rounded to 0.01°, once, and is removed when the position is cleared', () => {
    const located = { ...owner, location: { lat: 48.85661, lng: 2.35222, source: 'gps' as const, label: 'Paris' } };
    const done = settle(base({ owner: located }));
    expect(done.sent).toContain('area');
    const first = planSync(base({ owner: located }), uuid);
    expect(first.ops.some((o) => o.kind === 'area')).toBe(false); // the profile goes first
    const ready = planSync(base({ owner: located, hashes: { profile: done.hashes.profile } }), uuid).ops.find((o) => o.kind === 'area');
    expect(ready?.kind === 'area' && ready.row).toEqual({ member_id: UID, lat: 48.86, lng: 2.35 });
    expect(planSync(base({ owner: located, hashes: done.hashes, remoteIds: done.remoteIds }), uuid).ops).toEqual([]);
    const cleared = planSync(base({ hashes: done.hashes, remoteIds: done.remoteIds }), uuid).ops.find((o) => o.kind === 'area');
    expect(cleared?.kind === 'area' && cleared.row).toBeNull();
    // An account loaded from the server still sends the zone of this device.
    const hashes = settledHashes(base({ owner: located }), uuid);
    expect(planSync(base({ owner: located, hashes }), uuid).ops.map((o) => o.kind)).toContain('area');
  });

  it('the private address leaves once the profile exists, once, and again only when it changes', () => {
    const address = { street: '5 avenue Anatole France', postalCode: '75007', town: 'Paris', country: 'FR' as const };
    expect(planSync(base({ address }), uuid).ops.some((o) => o.kind === 'address')).toBe(false); // the profile goes first
    const done = settle(base({ address }));
    expect(done.sent).toContain('address');
    const op = planSync(base({ address, hashes: { profile: done.hashes.profile } }), uuid).ops.find((o) => o.kind === 'address');
    expect(op?.kind === 'address' && op.row).toEqual({ member_id: UID, street: '5 avenue Anatole France', postal_code: '75007', town: 'Paris', country: 'FR' });
    expect(planSync(base({ address, hashes: done.hashes, remoteIds: done.remoteIds }), uuid).ops).toEqual([]);
    const moved = planSync(base({ address: { ...address, street: '12 rue des Lilas' }, hashes: done.hashes, remoteIds: done.remoteIds }), uuid).ops;
    expect(moved.map((o) => o.kind)).toEqual(['address']);
  });

  it('a pet round-trips through its row', () => {
    const row = petRow(UID, uuid(), pet);
    const back = petFromRows({ ...row, weight_kg: '28.00' as unknown as number });
    expect(back).toMatchObject({ name: 'Pistache', breedId: 'labrador', weightKg: 28, estimatedAgeYears: 3 });
  });

  it('keeps the radius to the values the database accepts', () => {
    expect([3, 8, 12, 25, 50].map(toRadius)).toEqual([5, 10, 10, 20, 30]);
  });
});
