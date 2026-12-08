import { likeFromRow, showcaseLikeFromRow, likeKey, likeSummary, timeAgo, unseenLikes } from '../likes';

const now = new Date('2026-12-02T12:00:00Z');

describe('timeAgo', () => {
  it.each([
    ['2026-12-02T11:59:40Z', 'à l’instant'],
    ['2026-12-02T11:55:00Z', 'il y a 5 min'],
    ['2026-12-02T09:00:00Z', 'il y a 3 h'],
    ['2026-11-30T12:00:00Z', 'il y a 2 j'],
    ['2026-11-11T12:00:00Z', 'il y a 3 sem.'],
    ['2026-12-02T12:05:00Z', 'à l’instant'],
  ])('%s → %s', (iso, text) => expect(timeAgo(iso, now)).toBe(text));
});

describe('likes', () => {
  const row = { photo_id: 'p', pet_id: 'pet', pet_name: 'Pistache', member_id: 'm', handle: 'Ines41', first_name: 'Inès', avatar_path: null, created_at: '2026-12-02T11:00:00Z' };
  it('maps rows and keys', () => {
    const l = likeFromRow(row);
    expect(l).toEqual({ photoId: 'p', petId: 'pet', petName: 'Pistache', memberId: 'm', handle: 'Ines41', firstName: 'Inès', avatarPath: undefined, createdAt: row.created_at });
    expect(likeKey(l)).toBe('p:m');
  });
  it('unseen since the last look', () => {
    const l = [likeFromRow(row), likeFromRow({ ...row, member_id: 'n', created_at: '2026-12-02T09:00:00Z' })];
    expect(unseenLikes(l, undefined)).toHaveLength(2);
    expect(unseenLikes(l, '2026-12-02T10:00:00Z').map((x) => x.memberId)).toEqual(['m']);
  });
  it('counts per photo and mine', () => {
    expect(likeSummary([{ photo_id: 'a', member_id: 'me' }, { photo_id: 'a', member_id: 'x' }, { photo_id: 'b', member_id: 'x' }], 'me')).toEqual({
      a: { count: 2, mine: true },
      b: { count: 1, mine: false },
    });
  });
  it('a like on a Pet Sitter Pro photo or story (08/12/2026)', () => {
    const r = { photo_id: 's', kind: 'story', member_id: 'm', handle: 'Julie41', first_name: 'Julie', avatar_path: null, created_at: '2026-12-08T10:00:00Z' };
    expect(showcaseLikeFromRow(r)).toMatchObject({ photoId: 's', petId: '', memberId: 'm', handle: 'Julie41', story: true });
    expect(showcaseLikeFromRow({ ...r, kind: 'showcase', handle: null }).story).toBe(false);
  });
});
