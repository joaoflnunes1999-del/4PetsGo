import { endedElsewhere, isAccountGone, sessionEndNotice } from '../accountGone';

describe('a deleted account leaves every browser (05/12/2026)', () => {
  it('recognises the server refusal of a deleted account', () => {
    expect(isAccountGone(401, { code: 'ACCOUNT_DELETED', message: 'Ce compte a été supprimé.' })).toBe(true);
    expect(isAccountGone(403, { message: '{"code":"ACCOUNT_DELETED"}' })).toBe(true);
    expect(isAccountGone(401, { code: 'PGRST301', message: 'JWT expired' })).toBe(false);
    expect(isAccountGone(426, { code: 'APP_OUTDATED' })).toBe(false);
    expect(isAccountGone(200, { code: 'ACCOUNT_DELETED' })).toBe(false);
    expect(isAccountGone(401, null)).toBe(false);
  });

  it('a sign-out asked elsewhere ends the session here; one asked here does not', () => {
    expect(endedElsewhere('SIGNED_OUT', false, true, false)).toBe(true);
    expect(endedElsewhere('SIGNED_OUT', false, true, true)).toBe(false);
    expect(endedElsewhere('SIGNED_OUT', false, false, false)).toBe(false);
    expect(endedElsewhere('TOKEN_REFRESHED', true, true, false)).toBe(false);
    // Start-up: an account on the device whose session could not be renewed.
    expect(endedElsewhere('INITIAL_SESSION', false, true, false)).toBe(true);
    expect(endedElsewhere('INITIAL_SESSION', true, true, false)).toBe(false);
    expect(endedElsewhere('INITIAL_SESSION', false, false, false)).toBe(false);
  });

  it('says why on the sign-in screen', () => {
    expect(sessionEndNotice('deleted')).toMatch(/supprimé/);
    expect(sessionEndNotice('ended')).toMatch(/déconnecté/);
    expect(sessionEndNotice(undefined)).toBeUndefined();
  });
});
