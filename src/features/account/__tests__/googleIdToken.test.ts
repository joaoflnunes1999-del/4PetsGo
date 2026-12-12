import { googleAuthUrl, idTokenFrom, sha256Hex } from '../googleIdToken';

describe('Google ID token sign-in', () => {
  it('asks Google for an ID token that comes back to our own address', () => {
    const u = new URL(googleAuthUrl({ clientId: 'abc.apps.googleusercontent.com', redirectUri: 'https://4petsgo.com/auth/callback', nonceHash: 'n', state: 's', lang: 'pt' }));
    expect(u.origin + u.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(u.searchParams.get('redirect_uri')).toBe('https://4petsgo.com/auth/callback');
    expect(u.searchParams.get('response_type')).toBe('id_token');
    expect(u.searchParams.get('scope')).toBe('openid email profile');
    expect(u.searchParams.get('nonce')).toBe('n');
    expect(u.searchParams.get('state')).toBe('s');
    expect(u.searchParams.get('hl')).toBe('pt');
  });
  it('reads the token from the fragment only', () => {
    expect(idTokenFrom('https://4petsgo.com/auth/callback#state=s1&id_token=eyJ.a.b&authuser=0')).toEqual({ idToken: 'eyJ.a.b', state: 's1' });
    expect(idTokenFrom('https://4petsgo.com/auth/callback?code=x')).toBeUndefined();
    expect(idTokenFrom('https://4petsgo.com/auth/callback#error=access_denied')).toBeUndefined();
  });
  it('hashes the nonce as Supabase expects (hex SHA-256)', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
