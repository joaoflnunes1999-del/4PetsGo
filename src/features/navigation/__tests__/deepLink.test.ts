import { gateAction, isPublicPath, safeReturnTo } from '../deepLink';

const ADMIN = '/k7r2-v9q4-m3x8';

describe('links opened without an account', () => {
  it('lets the entry, sign-up, e-mail links and admin pages through', () => {
    for (const p of ['/', '/intro', '/welcome', '/onboarding/role', '/onboarding/sitter', '/auth/callback', '/auth/reset', '/pet-sitters', ADMIN]) expect(isPublicPath(p, ADMIN)).toBe(true);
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

  it('remembers a link opened without an account, never the page left by a sign-out', () => {
    const base = { signedIn: false, pending: false, adminRoute: ADMIN, signedOutHere: false };
    expect(gateAction({ ...base, path: '/request/4PG-AB12' })).toBe('remember');
    expect(gateAction({ ...base, path: '/settings', signedOutHere: true })).toBe('signin');
    expect(gateAction({ ...base, path: '/profile', signedOutHere: true })).toBe('signin');
    expect(gateAction({ ...base, path: '/welcome' })).toBe('none');
    expect(gateAction({ ...base, path: '/pets', signedIn: true })).toBe('none');
    expect(gateAction({ ...base, path: '/pets', pending: true })).toBe('none');
  });
});
