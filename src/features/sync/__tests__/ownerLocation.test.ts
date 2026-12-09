import { ownerFromRow, savedOwnerLocation } from '@/features/sync/rows';

const address = { street: '5 avenue Anatole France', postal_code: '75007', town: 'Paris' };
const row = { id: 'u1', first_name: 'Julie', handle: 'Julie41', city_id: 'paris', club_until: null } as never;

describe('saved search position', () => {
  it('comes back from the zone kept with the account, named after the address', () => {
    expect(savedOwnerLocation({ lat: 48.86, lng: 2.3 }, address)).toEqual({
      lat: 48.86,
      lng: 2.3,
      source: 'address',
      label: '5 avenue Anatole France, 75007 Paris',
      town: 'Paris',
    });
    expect(savedOwnerLocation({ lat: 48.86, lng: 2.3 }, undefined)?.label).toBe('Ma zone');
    expect(savedOwnerLocation(undefined, address)).toBeUndefined();
  });

  it('the position of this device wins, the saved one fills a new device', () => {
    const saved = savedOwnerLocation({ lat: 48.86, lng: 2.3 }, address);
    const here = { lat: 46.2, lng: 6.1, source: 'gps' as const, label: 'Ma position' };
    expect(ownerFromRow(row, { location: here }, undefined, saved).location).toBe(here);
    expect(ownerFromRow(row, undefined, undefined, saved).location).toBe(saved);
  });
});
