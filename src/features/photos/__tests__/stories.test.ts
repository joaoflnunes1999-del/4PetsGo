import { thumbPathOf } from '@/features/media/resize';
import { activeStories, hoursLeft, isExpired, PROFILE_PHOTO_LIMIT, profilePhotos, profileRoom, storyExpiry } from '../stories';

const T = Date.parse('2026-12-07T12:00:00Z');
const at = (h: number) => new Date(T + h * 3600_000).toISOString();

describe('stories and profile photos', () => {
  const photos = [
    { petId: 'a', createdAt: at(-50) },
    { petId: 'a', kind: 'profile' as const, createdAt: at(-5) },
    { petId: 'a', kind: 'story' as const, createdAt: at(-2), expiresAt: at(22) },
    { petId: 'a', kind: 'story' as const, createdAt: at(-30), expiresAt: at(-6) },
    { petId: 'b', kind: 'story' as const, createdAt: at(-1) },
  ];
  it('old photos without a kind are profile photos; stories are counted apart', () => {
    expect(profilePhotos(photos, 'a')).toHaveLength(2);
    expect(profileRoom(photos, 'a')).toBe(PROFILE_PHOTO_LIMIT - 2);
    expect(profileRoom([...Array(9)].map(() => ({ petId: 'c', createdAt: at(0) })), 'c')).toBe(0);
  });
  it('a story lasts 24 h', () => {
    expect(storyExpiry(at(0))).toBe(at(24));
    expect(activeStories(photos, 'a', T)).toHaveLength(1);
    expect(isExpired(photos[3], T)).toBe(true);
    expect(isExpired(photos[0], T)).toBe(false);
    expect(isExpired(photos[4], T + 23 * 3600_000)).toBe(true); // no expiry yet: 24 h after its creation
  });
  it('hours left, and the thumbnail next to the photo', () => {
    expect(hoursLeft(at(22), T)).toBe(22);
    expect(hoursLeft(at(0.2), T)).toBe(1);
    expect(hoursLeft(at(-1), T)).toBe(0);
    expect(thumbPathOf('u/p/x.jpg')).toBe('u/p/x_t.jpg');
  });
});
