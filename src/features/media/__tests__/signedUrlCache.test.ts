import { SIGNED_URL_SECONDS, splitCached, withSigned } from '../signedUrlCache';

describe('signed URL cache', () => {
  const now = 1_000_000_000_000;
  it('reuses a URL while it has enough time left, so the photo is not downloaded again', () => {
    const cache = withSigned({}, 'avatars', { 'u/avatar.jpg': 'https://x/1' }, now);
    expect(splitCached(cache, 'avatars', ['u/avatar.jpg', 'v/avatar.jpg'], now + 60_000)).toEqual({ hits: { 'u/avatar.jpg': 'https://x/1' }, missing: ['v/avatar.jpg'] });
  });
  it('signs again when the URL is close to expiring', () => {
    const cache = withSigned({}, 'avatars', { 'u/avatar.jpg': 'https://x/1' }, now);
    const late = now + SIGNED_URL_SECONDS * 1000 - 60 * 60 * 1000;
    expect(splitCached(cache, 'avatars', ['u/avatar.jpg'], late).missing).toEqual(['u/avatar.jpg']);
  });
  it('keeps buckets apart and drops expired entries', () => {
    const cache = withSigned({ 'old/x': { url: 'o', expiresAt: now - 1 } }, 'pet-photos', { 'u/a.jpg': 'p' }, now);
    expect(Object.keys(cache)).toEqual(['pet-photos/u/a.jpg']);
    expect(splitCached(cache, 'avatars', ['u/a.jpg'], now).missing).toEqual(['u/a.jpg']);
  });
});
