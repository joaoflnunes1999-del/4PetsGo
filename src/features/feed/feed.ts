/**
 * The Pet Sitter's home feed (founder's request of 07/12/2026): the pets they follow and their new photos, like an
 * Instagram feed. Pure helpers, tested.
 */
import type { BookingRequest, Species } from '@/domain/types';

export type StoryPet = { id: string; lastPhotoAt?: string };

/** A followed pet has something new when it posted a photo after the Pet Sitter last opened it. */
export function hasNew(pet: StoryPet, seen: Record<string, string>): boolean {
  if (!pet.lastPhotoAt) return false;
  const at = seen[pet.id];
  return !at || pet.lastPhotoAt > at;
}

/** Story row order: pets with something new first, then the most recently active. */
export function storyOrder<T extends StoryPet>(pets: T[], seen: Record<string, string>): T[] {
  return [...pets].sort((a, b) => Number(hasNew(b, seen)) - Number(hasNew(a, seen)) || (b.lastPhotoAt ?? '').localeCompare(a.lastPhotoAt ?? ''));
}

/** Owners who already booked this Pet Sitter (a locked request with them): their pets carry « Votre client ». */
export function clientOwnerIds(requests: Pick<BookingRequest, 'ownerId' | 'status' | 'lockedSitterId'>[], sitterId?: string): Set<string> {
  return new Set(requests.filter((r) => sitterId && r.status === 'locked' && r.lockedSitterId === sitterId).map((r) => r.ownerId));
}

export const SUGGESTION_LABEL = {
  client: 'votre client',
  request: 'demande reçue',
  city: 'près de chez vous',
  country: 'en France',
} as const;

/** Follow or unfollow, without duplicates, the newest follow first. */
export function toggledFollows(ids: string[], petId: string, follow: boolean): string[] {
  const rest = ids.filter((x) => x !== petId);
  return follow ? [petId, ...rest] : rest;
}

/**
 * Where the advertising banner sits in the feed (founder's request of 07/12/2026): under the photos newer than the
 * newest one already shown, so each new photo pushes it down; on top when nothing is new (or the first time).
 */
export function bannerIndex(posts: { createdAt: string }[], seenUpTo?: string): number {
  if (!seenUpTo) return 0;
  return posts.filter((p) => p.createdAt > seenUpTo).length;
}

/** The newest photo of a feed (what is « already shown » after this load). */
export const newestOf = (posts: { createdAt: string }[]): string | undefined => posts.reduce<string | undefined>((m, p) => (!m || p.createdAt > m ? p.createdAt : m), undefined);

/** The next page of the feed appended to the ones already shown: no photo twice, newest first, pets known once. */
export function mergePages<P extends { id: string }, Q extends { photoId: string; createdAt: string }>(
  a: { pets: P[]; posts: Q[] },
  b: { pets: P[]; posts: Q[] },
): { pets: P[]; posts: Q[] } {
  const ids = new Set(a.posts.map((p) => p.photoId));
  const petIds = new Set(a.pets.map((p) => p.id));
  return {
    pets: [...a.pets, ...b.pets.filter((p) => !petIds.has(p.id))],
    posts: [...a.posts, ...b.posts.filter((p) => !ids.has(p.photoId))].sort((x, y) => y.createdAt.localeCompare(x.createdAt)),
  };
}

/**
 * The story row (07/12/2026): each pet with a story still live in the feed, once, with its newest story; not yet
 * seen first, then the pets followed, then the newest. `isNew`: a story posted after the member last opened the pet.
 */
export function storyBubbles<P extends { id: string }>(
  posts: { petId: string; createdAt: string; photoKind?: string; expiresAt?: string }[],
  pets: P[],
  seen: Record<string, string>,
  follows: string[] = [],
  now = Date.now(),
): { pet: P; at: string; isNew: boolean }[] {
  const latest = new Map<string, string>();
  for (const p of posts) {
    if (p.photoKind !== 'story' || (p.expiresAt && Date.parse(p.expiresAt) <= now)) continue;
    if (!latest.has(p.petId) || p.createdAt > latest.get(p.petId)!) latest.set(p.petId, p.createdAt);
  }
  const byId = new Map(pets.map((p) => [p.id, p]));
  return [...latest.entries()]
    .filter(([id]) => byId.has(id))
    .map(([id, at]) => ({ pet: byId.get(id)!, at, isNew: !seen[id] || at > seen[id], followed: follows.includes(id) }))
    .sort((a, b) => Number(b.isNew) - Number(a.isNew) || Number(b.followed) - Number(a.followed) || b.at.localeCompare(a.at))
    .map(({ pet, at, isNew }) => ({ pet, at, isNew }));
}

/**
 * The member's own live stories (08/12/2026) added to the feed when it does not hold them yet: shown at once after
 * publishing, and in the demo (no server). Their bubble is the Pet Sitter's (`sitter:<id>`).
 */
export function withMyStories<
  P extends { id: string; name: string; ownerId: string; sitter?: boolean; avatarUri?: string; species: Species },
  Q extends { photoId: string; petId: string; uri: string; createdAt: string; photoKind?: string; expiresAt?: string },
>(
  feed: { pets: P[]; posts: Q[] },
  me: { id: string; name: string; avatarUri?: string },
  mine: { id: string; uri: string; caption?: string; kind?: string; createdAt?: string; expiresAt?: string }[],
  now = Date.now(),
): { pets: P[]; posts: Q[] } {
  const have = new Set(feed.posts.map((p) => p.photoId));
  const key = `sitter:${me.id}`;
  const add = mine.filter((s) => s.kind === 'story' && s.expiresAt && Date.parse(s.expiresAt) > now && !have.has(s.id));
  if (!add.length) return feed;
  const posts = [
    ...add.map((s) => ({ photoId: s.id, petId: key, uri: s.uri, createdAt: s.createdAt ?? new Date(now).toISOString(), photoKind: 'story', expiresAt: s.expiresAt, caption: s.caption }) as unknown as Q),
    ...feed.posts,
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const pets = feed.pets.some((p) => p.id === key)
    ? feed.pets
    : [...feed.pets, { id: key, name: me.name, ownerId: me.id, sitter: true, avatarUri: me.avatarUri, species: 'dog' } as unknown as P];
  return { pets, posts };
}

/**
 * The live stories of one bubble for the full-screen viewer (08/12/2026), oldest first like Instagram, without those
 * deleted in this session.
 */
export function storiesOf<Q extends { photoId: string; petId: string; createdAt: string; photoKind?: string; expiresAt?: string }>(
  posts: Q[],
  petId: string,
  removed: string[] = [],
  now = Date.now(),
): Q[] {
  return posts
    .filter((p) => p.petId === petId && p.photoKind === 'story' && (!p.expiresAt || Date.parse(p.expiresAt) > now) && !removed.includes(p.photoId))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Where the viewer starts: the first story not seen yet, else the first one. */
export function storyStart(stories: { createdAt: string }[], seenAt?: string): number {
  if (!seenAt) return 0;
  const i = stories.findIndex((s) => s.createdAt > seenAt);
  return i < 0 ? 0 : i;
}

/**
 * The ring around the Pet Sitter's photo on a feed post (founder's request of 10/12/2026): gold while the post is still
 * to see, grey once seen, like the story bubbles. A post is seen once its stories were opened (or the profile, for a
 * showcase photo) after it was published.
 */
export const postSeen = (seenAt: string | undefined, createdAt: string): boolean => !!seenAt && seenAt >= createdAt;
