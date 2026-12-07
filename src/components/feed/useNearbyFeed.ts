import { useCallback, useEffect, useState } from 'react';

import { mergePages, newestOf } from '@/features/feed/feed';
import { fetchNearbyFeed, type FeedPet, type FeedPost } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useFeedStore } from '@/store/feed';
import { useAppStore } from '@/store/useAppStore';

export type NearbyFeed = {
  pets: FeedPet[];
  posts: FeedPost[];
  /** Undefined while the first page loads. */
  loaded: boolean;
  failed: boolean;
  /** Another page may exist (the last one was full). */
  hasMore: boolean;
  loadingMore: boolean;
  /** The newest photo of the previous visit (read once the stored state is loaded, before this visit is recorded). */
  lastVisit?: string;
  reload: () => void;
  more: () => void;
};

const PAGE = 30;

/**
 * The photo feed by proximity (founder's decision of 07/12/2026), for Pet Sitters and Owners: photos within 30 km,
 * their own pets' and the pets they follow (the server decides, `nearby_feed`). Without a Supabase project (demo,
 * E2E) there are no other members: an empty feed.
 */
export function useNearbyFeed(): NearbyFeed {
  const uid = useAppStore((s) => s.sync?.uid);
  const live = isSupabaseConfigured && !!uid;
  const [pets, setPets] = useState<FeedPet[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [version, setVersion] = useState(0);
  const [lastVisit, setLastVisit] = useState<string>();

  useEffect(() => {
    if (!live) return;
    let alive = true;
    fetchNearbyFeed(undefined, PAGE)
      .then((f) => {
        if (!alive) return;
        setPets(f.pets);
        setPosts(f.posts);
        setLastVisit((v) => v ?? useFeedStore.getState().seenUpTo ?? '');
        const newest = newestOf(f.posts);
        if (newest) useFeedStore.getState().setSeenUpTo(newest);
        setHasMore(f.posts.length >= PAGE);
        setFailed(false);
        setLoaded(true);
      })
      .catch(() => {
        if (!alive) return;
        setFailed(true);
        setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [live, uid, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const more = useCallback(() => {
    const last = posts[posts.length - 1];
    if (!live || !last || loadingMore) return;
    setLoadingMore(true);
    fetchNearbyFeed(last.createdAt, PAGE)
      .then((f) => {
        const merged = mergePages({ pets, posts }, f);
        setPets(merged.pets);
        setPosts(merged.posts);
        setHasMore(f.posts.length >= PAGE);
      })
      .catch(() => setHasMore(false))
      .finally(() => setLoadingMore(false));
  }, [live, posts, pets, loadingMore]);

  return { pets, posts, loaded: live ? loaded : true, failed: live && failed, hasMore: live && hasMore, loadingMore, lastVisit, reload, more };
}
