import { create } from 'zustand';

import type { StoryComment } from '@/lib/remote';

export type ViewerStory = { photoId: string; uri: string; caption?: string; createdAt: string; expiresAt?: string };
/** The live stories of one Pet Sitter Pro, opened full screen from a bubble or a feed post. */
export type StoryViewerData = { sitterId: string; name: string; handle?: string; avatarUri?: string; stories: ViewerStory[]; start: number };

/**
 * The story viewer (founder's request of 08/12/2026: a bubble opens the story, like Instagram, not the profile). Kept
 * in memory only: what `/story` shows, the stories deleted in this session (hidden from the feed at once) and, in the
 * demo without a server, the comments written on this device.
 */
type StoryState = {
  viewer?: StoryViewerData;
  removed: string[];
  demoComments: Record<string, StoryComment[]>;
  open: (viewer: StoryViewerData) => void;
  markRemoved: (id: string) => void;
  unmarkRemoved: (id: string) => void;
  setDemoComments: (photoId: string, comments: StoryComment[]) => void;
};

export const useStoryStore = create<StoryState>()((set) => ({
  removed: [],
  demoComments: {},
  open: (viewer) => set({ viewer }),
  markRemoved: (id) => set((s) => ({ removed: s.removed.includes(id) ? s.removed : [...s.removed, id] })),
  unmarkRemoved: (id) => set((s) => ({ removed: s.removed.filter((x) => x !== id) })),
  setDemoComments: (photoId, comments) => set((s) => ({ demoComments: { ...s.demoComments, [photoId]: comments } })),
}));
