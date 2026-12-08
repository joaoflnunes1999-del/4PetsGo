import { router } from 'expo-router';

import { storiesOf, storyStart } from '@/features/feed/feed';
import type { FeedPet, FeedPost } from '@/lib/remote';
import { useFeedStore } from '@/store/feed';
import { useStoryStore } from '@/store/stories';

/**
 * Opens the live stories of a Pet Sitter Pro full screen (`/story`, founder's request of 08/12/2026), at the first one
 * not seen yet, or at `photoId` (a story post of the feed). Returns false when nothing is live any more.
 */
export function openStories(pet: FeedPet, posts: FeedPost[], photoId?: string): boolean {
  const stories = storiesOf(posts, pet.id, useStoryStore.getState().removed);
  if (!stories.length) return false;
  const at = photoId ? stories.findIndex((s) => s.photoId === photoId) : -1;
  const start = at >= 0 ? at : storyStart(stories, useFeedStore.getState().seen[pet.id]);
  useStoryStore.getState().open({
    sitterId: pet.ownerId,
    name: pet.name,
    handle: pet.ownerHandle,
    avatarUri: pet.avatarUri,
    start,
    stories: stories.map((s) => ({ photoId: s.photoId, uri: s.fullUri ?? s.uri, caption: s.caption, createdAt: s.createdAt, expiresAt: s.expiresAt })),
  });
  useFeedStore.getState().markSeen(pet.id, stories[stories.length - 1].createdAt);
  router.push('/story');
  return true;
}
