import { create } from 'zustand';

/**
 * Whether the requests and missions were read from the server yet (not saved on the device): the lists show a
 * skeleton while the first read runs, and « Réessayer » when it failed, instead of an empty list that looks like
 * « you have nothing » (UX review, rule 7).
 */
export type LoadState = 'idle' | 'loading' | 'loaded' | 'error';
export const useSyncStatus = create<{ requests: LoadState; set: (s: LoadState) => void }>((set) => ({
  requests: 'idle',
  set: (requests) => set({ requests }),
}));
