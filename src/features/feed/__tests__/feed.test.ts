import { clientOwnerIds, hasNew, storyOrder, toggledFollows } from '../feed';

describe('pet feed', () => {
  it('marks a pet as new until its latest photo has been seen', () => {
    expect(hasNew({ id: 'a', lastPhotoAt: '2026-12-07T10:00:00Z' }, {})).toBe(true);
    expect(hasNew({ id: 'a', lastPhotoAt: '2026-12-07T10:00:00Z' }, { a: '2026-12-07T11:00:00Z' })).toBe(false);
    expect(hasNew({ id: 'a', lastPhotoAt: '2026-12-07T12:00:00Z' }, { a: '2026-12-07T11:00:00Z' })).toBe(true);
    expect(hasNew({ id: 'a' }, {})).toBe(false);
  });
  it('puts the pets with something new first, then the most recent', () => {
    const pets = [{ id: 'old', lastPhotoAt: '2026-12-01' }, { id: 'seen', lastPhotoAt: '2026-12-06' }, { id: 'new', lastPhotoAt: '2026-12-05' }];
    expect(storyOrder(pets, { seen: '2026-12-07', old: '2026-12-02' }).map((p) => p.id)).toEqual(['new', 'seen', 'old']);
  });
  it('knows the owners who booked this Pet Sitter', () => {
    const reqs = [
      { ownerId: 'o1', status: 'locked' as const, lockedSitterId: 's1' },
      { ownerId: 'o2', status: 'open' as const, lockedSitterId: undefined },
      { ownerId: 'o3', status: 'locked' as const, lockedSitterId: 's2' },
    ];
    expect([...clientOwnerIds(reqs, 's1')]).toEqual(['o1']);
    expect(clientOwnerIds(reqs, undefined).size).toBe(0);
  });
  it('follows without duplicates, newest first', () => {
    expect(toggledFollows(['a', 'b'], 'b', true)).toEqual(['b', 'a']);
    expect(toggledFollows(['a', 'b'], 'a', false)).toEqual(['b']);
  });
});
