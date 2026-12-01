import { authCodeFrom, AUTH_NOT_CONFIGURED, isSupabaseConfigured, isValidEmail, signInWithEmailPassword, signInWithGoogle } from '../supabase';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

describe('auth helpers', () => {
  it('validates e-mail addresses', () => {
    expect(isValidEmail('julie@exemple.fr')).toBe(true);
    expect(isValidEmail(' julie@exemple.fr ')).toBe(true);
    expect(isValidEmail('julie@')).toBe(false);
    expect(isValidEmail('julie exemple.fr')).toBe(false);
  });
  it('reads the one-time code of a callback link (query or fragment)', () => {
    expect(authCodeFrom('fourpetsgo://auth/callback?code=abc-123')).toBe('abc-123');
    expect(authCodeFrom('https://app.4petsgo.com/auth/callback#code=x%2Fy&type=signup')).toBe('x/y');
    expect(authCodeFrom('fourpetsgo://auth/callback?error=access_denied')).toBeUndefined();
  });
  it('reports a clear message when Supabase is not configured', async () => {
    if (isSupabaseConfigured) return;
    expect((await signInWithEmailPassword('julie@exemple.fr', 'chien2026')).error).toBe(AUTH_NOT_CONFIGURED);
    expect(await signInWithGoogle()).toBe(AUTH_NOT_CONFIGURED);
  });
});
