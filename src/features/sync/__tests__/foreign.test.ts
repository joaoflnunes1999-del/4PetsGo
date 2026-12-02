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
