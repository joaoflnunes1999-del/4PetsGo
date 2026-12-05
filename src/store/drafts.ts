import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { useAppStore } from './useAppStore';

/**
 * Drafts kept on the device (UX review, rule 12): a half-typed message, review, First Night Update, request or
 * sign-up form survives going back or closing the app. Never a password. Removed once sent, and all of them when
 * the member signs out or deletes their account (another person may use the device next).
 */
type Drafts = { drafts: Record<string, unknown>; put: (key: string, value: unknown) => void; drop: (prefix: string) => void; clear: () => void };

export const useDraftStore = create<Drafts>()(
  persist(
    (set) => ({
      drafts: {},
      put: (key, value) => set((s) => ({ drafts: { ...s.drafts, [key]: value } })),
      drop: (prefix) => set((s) => ({ drafts: Object.fromEntries(Object.entries(s.drafts).filter(([k]) => !k.startsWith(prefix))) })),
      clear: () => set({ drafts: {} }),
    }),
    { name: '4petsgo-drafts', storage: createJSONStorage(() => AsyncStorage), version: 1 },
  ),
);

/** Like useState, but the value is kept on the device under `key` until it is sent (`dropDrafts`). */
export function useDraft<T>(key: string, initial: T): [T, (next: T | ((prev: T) => T)) => void] {
  const stored = useDraftStore((s) => s.drafts[key]) as T | undefined;
  const value = stored === undefined ? initial : stored;
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = (useDraftStore.getState().drafts[key] as T | undefined) ?? initial;
      useDraftStore.getState().put(key, typeof next === 'function' ? (next as (p: T) => T)(prev) : next);
    },
    // `initial` is a fresh literal on every render: only the key decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return [value, set];
}

/** Forgets the drafts whose key starts with `prefix` (once sent). */
export const dropDrafts = (prefix: string) => useDraftStore.getState().drop(prefix);

// Signed out or account deleted: the next person on this device starts with empty forms.
useAppStore.subscribe((s, prev) => {
  if (prev.role && !s.role) useDraftStore.getState().clear();
});
