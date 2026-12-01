import { isSessionResponse, withLocalExpiry } from '../sessionClock';

describe('session expiry on the device clock', () => {
  it('recomputes the end from the device clock, whatever the server time says', () => {
    // Device clock 70 minutes ahead of the server: the server's expires_at would already be in the past.
    const serverNow = 1_800_000_000;
    const deviceNow = serverNow + 70 * 60;
    const body = { access_token: 'a', expires_in: 3600, expires_at: serverNow + 3600 };
    expect(withLocalExpiry(body, deviceNow).expires_at).toBe(deviceNow + 3600);
    expect(withLocalExpiry(body, deviceNow).access_token).toBe('a');
  });

  it('leaves other answers alone', () => {
    expect(withLocalExpiry({ error: 'x' } as { error: string; expires_in?: number }, 1)).toEqual({ error: 'x' });
    expect(isSessionResponse('https://x.supabase.co/auth/v1/token?grant_type=refresh_token')).toBe(true);
    expect(isSessionResponse('https://x.supabase.co/auth/v1/verify')).toBe(true);
    expect(isSessionResponse('https://x.supabase.co/auth/v1/settings')).toBe(false);
    expect(isSessionResponse('https://x.supabase.co/rest/v1/profiles')).toBe(false);
  });
});
