/**
 * Google sign-in on the web without the Supabase redirect (founder's choice B of 12/12/2026): Google showed
 * « utrtyceyxghbrfiiprvp.supabase.co », which did not inspire trust. The page now asks Google itself for an ID token
 * (OpenID Connect, `response_type=id_token`) with our own address as the return, so Google shows « 4petsgo.com »;
 * the token then opens the Supabase session (`signInWithIdToken`). Pure helpers, tested.
 */

const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';

export function googleAuthUrl(o: { clientId: string; redirectUri: string; nonceHash: string; state: string; lang?: string }): string {
  const q = new URLSearchParams({
    client_id: o.clientId,
    redirect_uri: o.redirectUri,
    response_type: 'id_token',
    scope: 'openid email profile',
    nonce: o.nonceHash,
    state: o.state,
    prompt: 'select_account',
  });
  if (o.lang) q.set('hl', o.lang);
  return `${GOOGLE_AUTH}?${q.toString()}`;
}

/** The ID token and state Google sent back in the fragment (`#id_token=…&state=…`), if any. */
export function idTokenFrom(url: string): { idToken: string; state?: string } | undefined {
  const hash = url.split('#')[1];
  if (!hash) return undefined;
  const q = new URLSearchParams(hash);
  const idToken = q.get('id_token');
  return idToken ? { idToken, state: q.get('state') ?? undefined } : undefined;
}

/** Random URL-safe string (nonce, state). */
export function randomToken(bytes = 24): string {
  const a = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Hex SHA-256: Google receives the hash of the nonce, Supabase the nonce itself (it compares the two). */
export async function sha256Hex(text: string): Promise<string> {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}
