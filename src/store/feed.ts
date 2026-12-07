import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { toggledFollows } from '@/features/feed/feed';
import { setPetFollow } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';

import { useAppStore } from './useAppStore';

/**
 * The Pet Sitter's follows (server truth, cached here for an instant feed) and when they last saw each pet's
 * photos (the coloured ring of the story row). Kept on the device; cleared with the account.
 */
type FeedState = {
  follows: string[];
  seen: Record<string, string>;
  /** The newest photo already shown in the feed: the photos posted after it come above the banner. */
  seenUpTo?: string;
  setSeenUpTo: (at: string) => void;
  setFollows: (ids: string[]) => void;
  markSeen: (petId: string, at?: string) => void;
  clear: () => void;
};

export const useFeedStore = create<FeedState>()(
  persist(
    (set) => ({
      follows: [],
      seen: {},
      setFollows: (follows) => set({ follows }),
      markSeen: (petId, at = new Date().toISOString()) => set((s) => ({ seen: { ...s.seen, [petId]: at } })),
      setSeenUpTo: (seenUpTo) => set({ seenUpTo }),
      clear: () => set({ follows: [], seen: {}, seenUpTo: undefined }),
    }),
    { name: '4petsgo-feed', storage: createJSONStorage(() => AsyncStorage), version: 1 },
  ),
);

/** Follow or unfollow a pet: shown at once, put back if the server refuses. */
export async function toggleFollow(petId: string, follow: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  const before = useFeedStore.getState().follows;
  useFeedStore.getState().setFollows(toggledFollows(before, petId, follow));
  const uid = useAppStore.getState().sync?.uid;
  if (!isSupabaseConfigured || !uid) return { ok: true }; // demo: on this device only
  try {
    await setPetFollow(petId, uid, follow);
    return { ok: true };
  } catch (e) {
    useFeedStore.getState().setFollows(before);
    return { ok: false, error: e instanceof Error ? e.message : 'Le service est momentanément indisponible. Réessayez dans un instant.' };
  }
}

// Signed out or account deleted: the follows of this account are not shown to the next person on the device.
useAppStore.subscribe((s, prev) => {
  if (prev.role && !s.role) useFeedStore.getState().clear();
});
