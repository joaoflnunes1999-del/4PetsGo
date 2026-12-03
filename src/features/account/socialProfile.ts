/**
 * What a Google (or Apple) account already tells us at sign-up: first name, last name, e-mail and photo.
 * The sign-up forms start from it, so the member only fills in their password and the pet-sitting details.
 * (Google does not share a birth date with a standard sign-in: a Pet Sitter still types it, 18+ is checked.)
 */
export type SocialProfile = {
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  /** How the account signs in: an e-mail account already has its password, so the form never asks for one again. */
  provider?: 'google' | 'apple' | 'email';
  hasPassword?: boolean;
};

type AppMeta = { provider?: unknown; providers?: unknown } | null | undefined;

/** Which way in the session used, and whether the account already has a password (e-mail sign-up). */
export function accountKind(app: AppMeta): Pick<SocialProfile, 'provider' | 'hasPassword'> {
  const list = Array.isArray(app?.providers) ? app.providers.filter((p): p is string => typeof p === 'string') : [];
  const main = typeof app?.provider === 'string' ? app.provider : list[0];
  const provider = main === 'google' || main === 'apple' || main === 'email' ? main : undefined;
  return { provider, hasPassword: provider === 'email' || list.includes('email') };
}

/** « Connecté avec Google · x » for a Google or Apple account, « Connecté · x » for an e-mail account. */
export function signedInLabel(p: Pick<SocialProfile, 'email' | 'provider'>): string {
  if (!p.email) return 'Vous êtes connecté.';
  if (p.provider === 'google') return `Connecté avec Google · ${p.email}`;
  if (p.provider === 'apple') return `Connecté avec Apple · ${p.email}`;
  return `Connecté · ${p.email}`;
}

type Meta = Partial<Record<'given_name' | 'family_name' | 'full_name' | 'name' | 'first_name' | 'last_name' | 'picture' | 'avatar_url', unknown>>;

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function profileFromMetadata(meta: Meta | null | undefined, email: string | null | undefined): SocialProfile {
  const m = meta ?? {};
  const full = str(m.full_name) || str(m.name);
  const [firstFromFull, ...rest] = full.split(/\s+/).filter(Boolean);
  const firstName = str(m.given_name) || str(m.first_name) || firstFromFull || '';
  const lastName = str(m.family_name) || str(m.last_name) || rest.join(' ');
  const avatar = str(m.avatar_url) || str(m.picture);
  return { email: (email ?? '').trim().toLowerCase(), firstName, lastName, avatarUrl: /^https:\/\//.test(avatar) ? avatar : undefined };
}
