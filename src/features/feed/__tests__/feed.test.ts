import { bannerIndex, mergePages, storyBubbles, newestOf, clientOwnerIds, hasNew, storyOrder, toggledFollows, withMyStories, storiesOf, storyStart, postSeen } from '../feed';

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

describe('my stories in the feed (Pro, 08/12/2026)', () => {
  const now = Date.parse('2026-12-08T12:00:00Z');
  const me = { id: 'u1', name: 'Nora', avatarUri: 'a.jpg' };
  const story = { id: 's1', uri: 's.jpg', kind: 'story', createdAt: '2026-12-08T11:00:00Z', expiresAt: '2026-12-09T11:00:00Z' };
  it('adds my live stories once, with my Pro bubble', () => {
    const empty: { pets: { id: string; name: string; ownerId: string; sitter?: boolean; species: 'dog' | 'cat' }[]; posts: { photoId: string; petId: string; uri: string; createdAt: string; photoKind?: string }[] } = { pets: [], posts: [] };
    const out = withMyStories(empty, me, [story, { id: 'g1', uri: 'g.jpg' }, { ...story, id: 's0', expiresAt: '2026-12-08T10:00:00Z' }], now);
    expect(out.posts.map((p) => p.photoId)).toEqual(['s1']);
    expect(out.posts[0]).toMatchObject({ petId: 'sitter:u1', photoKind: 'story' });
    expect(out.pets).toEqual([{ id: 'sitter:u1', name: 'Nora', ownerId: 'u1', sitter: true, avatarUri: 'a.jpg', species: 'dog' }]);
  });
  it('leaves the feed alone when it already holds them', () => {
    const feed = { pets: [{ id: 'sitter:u1', name: 'Nora', ownerId: 'u1', sitter: true, species: 'dog' as const }], posts: [{ photoId: 's1', petId: 'sitter:u1', uri: 'x', createdAt: story.createdAt, photoKind: 'story' }] };
    expect(withMyStories(feed, me, [story], now)).toBe(feed);
  });
});

describe('storiesOf / storyStart', () => {
  const now = Date.parse('2026-12-08T12:00:00Z');
  const s = (photoId: string, createdAt: string, extra: object = {}) => ({ photoId, petId: 'sitter:a', createdAt, photoKind: 'story', expiresAt: '2026-12-09T10:00:00Z', ...extra });
  const posts = [
    s('b', '2026-12-08T10:00:00Z'),
    s('a', '2026-12-08T09:00:00Z'),
    s('x', '2026-12-07T09:00:00Z', { expiresAt: '2026-12-08T09:00:00Z' }),
    s('g', '2026-12-08T11:00:00Z', { photoKind: 'showcase' }),
    s('o', '2026-12-08T11:00:00Z', { petId: 'sitter:b' }),
    s('d', '2026-12-08T11:30:00Z'),
  ];
  it('keeps the live stories of the bubble, oldest first, without the deleted ones', () => {
    expect(storiesOf(posts, 'sitter:a', ['d'], now).map((p) => p.photoId)).toEqual(['a', 'b']);
  });
  it('starts at the first story not seen yet', () => {
    const list = storiesOf(posts, 'sitter:a', [], now);
    expect(storyStart(list)).toBe(0);
    expect(storyStart(list, '2026-12-08T09:30:00Z')).toBe(1);
    expect(storyStart(list, '2026-12-08T12:00:00Z')).toBe(0);
  });
});

describe('postSeen', () => {
  it('is gold until the stories were opened after the post, grey after', () => {
    expect(postSeen(undefined, '2026-12-10T10:00:00Z')).toBe(false);
    expect(postSeen('2026-12-10T09:00:00Z', '2026-12-10T10:00:00Z')).toBe(false);
    expect(postSeen('2026-12-10T10:00:00Z', '2026-12-10T10:00:00Z')).toBe(true);
    expect(postSeen('2026-12-10T11:00:00Z', '2026-12-10T10:00:00Z')).toBe(true);
  });
});
