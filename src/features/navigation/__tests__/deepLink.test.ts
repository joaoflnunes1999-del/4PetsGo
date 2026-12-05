import { isPublicPath, safeReturnTo } from '../deepLink';

const ADMIN = '/k7r2-v9q4-m3x8';

describe('links opened without an account', () => {
  it('lets the entry, sign-up, e-mail links and admin pages through', () => {
    for (const p of ['/', '/intro', '/welcome', '/onboarding/role', '/onboarding/sitter', '/auth/callback', '/auth/reset', ADMIN]) expect(isPublicPath(p, ADMIN)).toBe(true);
  });

  it('protects member pages', () => {
    for (const p of ['/request/4PG-AB12', '/mission/4PG-AB12', '/sitter/abc', '/animal/x', '/owner/y', '/pets', '/settings']) expect(isPublicPath(p, ADMIN)).toBe(false);
  });

  it('only comes back to a page of the app', () => {
    expect(safeReturnTo('/request/4PG-AB12', ADMIN)).toBe('/request/4PG-AB12');
    expect(safeReturnTo('//evil.example/x', ADMIN)).toBeUndefined();
    expect(safeReturnTo('https://evil.example', ADMIN)).toBeUndefined();
    expect(safeReturnTo('/welcome', ADMIN)).toBeUndefined();
    expect(safeReturnTo(undefined, ADMIN)).toBeUndefined();
  });
});
