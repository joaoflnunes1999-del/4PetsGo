/**
 * The Pet Sitter's home feed (founder's request of 07/12/2026): the pets they follow and their new photos, like an
 * Instagram feed. Pure helpers, tested.
 */
import type { BookingRequest } from '@/domain/types';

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
