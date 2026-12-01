/**
 * What a Google (or Apple) account already tells us at sign-up: first name, last name, e-mail and photo.
 * The sign-up forms start from it, so the member only fills in their password and the pet-sitting details.
 * (Google does not share a birth date with a standard sign-in: a Pet Sitter still types it, 18+ is checked.)
 */
export type SocialProfile = { email: string; firstName: string; lastName: string; avatarUrl?: string };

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
