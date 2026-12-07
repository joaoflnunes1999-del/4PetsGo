/**
 * Stories of 24 hours and a profile of 6 photos (founder's decision of 07/12/2026). A pet photo is either a
 * 'profile' photo (kept, 6 per pet at most, the main photo among them) or a 'story' (shown 24 h in the feed, then
 * erased). The server applies the same rules (`pet_photo_rules`). Pure helpers, tested.
 */
export const PROFILE_PHOTO_LIMIT = 6;
export const SHOWCASE_PHOTO_LIMIT = 12;
export const STORY_HOURS = 24;
const HOUR = 3600_000;

export type PhotoKind = 'profile' | 'story';
type KindedPhoto = { petId: string; kind?: PhotoKind; createdAt: string; expiresAt?: string };

export const kindOf = (p: { kind?: PhotoKind }): PhotoKind => p.kind ?? 'profile';

/** When a story made now (or at `createdAt`) expires. */
export const storyExpiry = (createdAt: string) => new Date(Date.parse(createdAt) + STORY_HOURS * HOUR).toISOString();

/** A story is over once its expiry has passed (the server erases it within the hour). */
export function isExpired(p: KindedPhoto, now = Date.now()): boolean {
  if (kindOf(p) !== 'story') return false;
  return Date.parse(p.expiresAt ?? storyExpiry(p.createdAt)) <= now;
}

export const profilePhotos = <T extends KindedPhoto>(photos: T[], petId: string): T[] =>
  photos.filter((p) => p.petId === petId && kindOf(p) === 'profile');

export const activeStories = <T extends KindedPhoto>(photos: T[], petId: string, now = Date.now()): T[] =>
  photos.filter((p) => p.petId === petId && kindOf(p) === 'story' && !isExpired(p, now));

/** How many profile photos can still be added to this pet. */
export const profileRoom = (photos: KindedPhoto[], petId: string) => Math.max(0, PROFILE_PHOTO_LIMIT - profilePhotos(photos, petId).length);

/** Whole hours left before a story ends (at least 1 while it lasts, 0 once over). */
export function hoursLeft(expiresAt: string, now = Date.now()): number {
  const ms = Date.parse(expiresAt) - now;
  return ms <= 0 ? 0 : Math.max(1, Math.ceil(ms / HOUR));
}
