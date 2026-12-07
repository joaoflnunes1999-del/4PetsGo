import { bannerIndex, mergePages, storyBubbles, newestOf, clientOwnerIds, hasNew, storyOrder, toggledFollows } from '../feed';

describe('pet feed', () => {
  it('story row: one bubble per pet with a live story, unseen first, then followed, then newest', () => {
    const now = Date.parse('2026-12-07T12:00:00Z');
    const posts = [
      { petId: 'a', createdAt: '2026-12-07T10:00:00Z', photoKind: 'story', expiresAt: '2026-12-08T10:00:00Z' },
      { petId: 'a', createdAt: '2026-12-07T11:00:00Z', photoKind: 'story', expiresAt: '2026-12-08T11:00:00Z' },
      { petId: 'b', createdAt: '2026-12-07T09:00:00Z', photoKind: 'story', expiresAt: '2026-12-08T09:00:00Z' },
      { petId: 'c', createdAt: '2026-12-07T11:30:00Z', photoKind: 'profile' },
      { petId: 'd', createdAt: '2026-12-06T09:00:00Z', photoKind: 'story', expiresAt: '2026-12-07T09:00:00Z' },
      { petId: 'e', createdAt: '2026-12-07T08:00:00Z', photoKind: 'story', expiresAt: '2026-12-08T08:00:00Z' },
    ];
    const pets = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));
    const row = storyBubbles(posts, pets, { a: '2026-12-07T11:30:00Z' }, ['e'], now);
    expect(row.map((r) => r.pet.id)).toEqual(['e', 'b', 'a']);
    expect(row.find((r) => r.pet.id === 'a')).toMatchObject({ at: '2026-12-07T11:00:00Z', isNew: false });
  });

  it('the next page joins the feed without doubles, newest first', () => {
    const a = { pets: [{ id: 'p1' }], posts: [{ photoId: 'x3', createdAt: '2026-12-07T10:00:00Z' }, { photoId: 'x2', createdAt: '2026-12-07T09:00:00Z' }] };
    const b = { pets: [{ id: 'p1' }, { id: 'p2' }], posts: [{ photoId: 'x2', createdAt: '2026-12-07T09:00:00Z' }, { photoId: 'x1', createdAt: '2026-12-07T08:00:00Z' }] };
    const m = mergePages(a, b);
    expect(m.posts.map((p) => p.photoId)).toEqual(['x3', 'x2', 'x1']);
    expect(m.pets.map((p) => p.id)).toEqual(['p1', 'p2']);
  });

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
  it('knows the newest photo', () => {
    expect(newestOf([{ createdAt: 'a' }, { createdAt: 'c' }, { createdAt: 'b' }])).toBe('c');
    expect(newestOf([])).toBeUndefined();
  });
  it('puts the banner under the photos newer than the newest one already shown', () => {
    const posts = [{ createdAt: '2026-12-07T12:00:00Z' }, { createdAt: '2026-12-07T09:00:00Z' }, { createdAt: '2026-12-06T09:00:00Z' }];
    expect(bannerIndex(posts, '2026-12-07T08:00:00Z')).toBe(2);
    expect(bannerIndex(posts, '2026-12-07T13:00:00Z')).toBe(0);
    expect(bannerIndex(posts, undefined)).toBe(0);
  });
});
