import type { PetPhoto, PetProfile } from '@/domain/types';

import { dropForeignData } from '../foreign';

const pet = (id: string) => ({ id, name: id }) as unknown as PetProfile;
const photo = (id: string, petId: string, remotePath?: string) => ({ id, petId, uri: 'x', createdAt: '', remotePath }) as PetPhoto;
const UUID = '11111111-2222-4333-8444-555555555555';

describe('dropForeignData', () => {
  const sync = { uid: 'old', hashes: {}, remoteIds: { pet_a: UUID, photo_a: UUID } };

  it('keeps everything for the same account or a device never linked', () => {
    const input = { sync, pets: [pet('pet_a')], photos: [photo('photo_a', 'pet_a')] };
    expect(dropForeignData(input, 'old')).toEqual({ foreign: false, pets: input.pets, photos: input.photos });
    expect(dropForeignData({ ...input, sync: undefined }, 'new').foreign).toBe(false);
  });

  it('drops what belonged to the previous account, keeps what was just created', () => {
    const r = dropForeignData(
      {
        sync,
        pets: [pet('pet_a'), pet(UUID), pet('pet_new')],
        photos: [photo('photo_a', 'pet_a'), photo('photo_b', 'pet_new', 'old/x.jpg'), photo('photo_new', 'pet_new')],
      },
      'new',
    );
    expect(r.foreign).toBe(true);
    expect(r.pets.map((p) => p.id)).toEqual(['pet_new']);
    expect(r.photos.map((p) => p.id)).toEqual(['photo_new']);
  });
});

describe('localDataBelongsTo (a new account without a profile)', () => {
  const { localDataBelongsTo } = jest.requireActual('../foreign') as typeof import('../foreign');
  it('keeps the profile typed in this e-mail sign-up for the same address', () => {
    expect(localDataBelongsTo({ authPending: { email: 'julie@example.com' } }, 'u1', 'Julie@Example.com')).toBe(true);
  });
  it('never gives a Google sign-in what an earlier (deleted) account left on the device', () => {
    expect(localDataBelongsTo({}, 'u1', 'julie@example.com')).toBe(false);
    // what an old tab wrote back (profile made for the deleted account, or with no mark at all)
    expect(localDataBelongsTo({ profileFor: 'u0' }, 'u1', 'julie@example.com')).toBe(false);
    expect(localDataBelongsTo({ profileFor: 'signup' }, 'u1', 'julie@example.com')).toBe(false);
  });
  it('keeps the profile filled in after a Google sign-in, in that account\'s session', () => {
    expect(localDataBelongsTo({ profileFor: 'u1' }, 'u1', 'julie@example.com')).toBe(true);
  });
  it('never gives it to another address', () => {
    expect(localDataBelongsTo({ authPending: { email: 'marc@example.com' } }, 'u1', 'julie@example.com')).toBe(false);
    expect(localDataBelongsTo({ authPending: { email: 'marc@example.com' } }, 'u1', undefined)).toBe(false);
  });
  it('knows when the profile is already on the server for this account', () => {
    const { profileOnServer } = jest.requireActual('../foreign') as typeof import('../foreign');
    expect(profileOnServer({ sync: { uid: 'u1', hashes: { profile: 'h' }, remoteIds: {} } }, 'u1')).toBe(true);
    expect(profileOnServer({ sync: { uid: 'u1', hashes: {}, remoteIds: {} } }, 'u1')).toBe(false);
    expect(profileOnServer({ sync: { uid: 'u0', hashes: { profile: 'h' }, remoteIds: {} } }, 'u1')).toBe(false);
    expect(profileOnServer({}, 'u1')).toBe(false);
  });
});

describe('savedIdentity (another tab changed account)', () => {
  const { savedIdentity } = jest.requireActual('../foreign') as typeof import('../foreign');
  const saved = (state: object) => JSON.stringify({ state, version: 9 });
  it('is the same while the account and profile are the same', () => {
    const a = saved({ sync: { uid: 'u1' }, role: 'owner', owner: { id: 'u1' }, pets: [] });
    const b = saved({ sync: { uid: 'u1' }, role: 'owner', owner: { id: 'u1' }, pets: [{ id: 'p' }] });
    expect(savedIdentity(a)).toBe(savedIdentity(b));
  });
  it('changes when the account was deleted, signed out or replaced', () => {
    const before = savedIdentity(saved({ sync: { uid: 'u1' }, role: 'owner', owner: { id: 'u1' } }));
    expect(savedIdentity(saved({ pets: [] }))).not.toBe(before);
    expect(savedIdentity(saved({ sync: { uid: 'u2' }, role: 'owner', owner: { id: 'u2' } }))).not.toBe(before);
    expect(savedIdentity(null)).not.toBe(before);
  });
  it('survives a damaged copy', () => {
    expect(savedIdentity('{oops')).toBe('');
  });
});

describe('tabAction (another tab rewrote the saved data)', () => {
  const { tabAction, savedIdentity } = jest.requireActual('../foreign') as typeof import('../foreign');
  const saved = (state: object) => JSON.stringify({ state, version: 9 });
  const me = savedIdentity(saved({ sync: { uid: 'u1' }, role: 'owner', owner: { id: 'u1' } }));
  it('same account: re-read, no reload', () => {
    expect(tabAction(saved({ sync: { uid: 'u1' }, role: 'owner', owner: { id: 'u1' }, pets: [1] }), me, 'u1', 0, 60_000)).toBe('rehydrate');
  });
  it('the other tab signed out or deleted the account: reload once', () => {
    expect(tabAction(saved({}), me, undefined, 0, 60_000)).toBe('reload');
    expect(tabAction(saved({}), me, undefined, 55_000, 60_000)).toBe('rehydrate'); // never twice within 10 s
  });
  it('the other tab signed in another account: reload', () => {
    expect(tabAction(saved({ sync: { uid: 'u2' }, role: 'owner', owner: { id: 'u2' } }), me, 'u2', 0, 60_000)).toBe('reload');
  });
  it('an old tab writes an obsolete account: this tab stays and writes its state back (no flashing)', () => {
    expect(tabAction(saved({ sync: { uid: 'old' }, role: 'owner', owner: { id: 'old' } }), me, 'u1', 0, 60_000)).toBe('reassert');
  });
});
