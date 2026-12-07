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
