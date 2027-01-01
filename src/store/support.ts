import { useEffect } from 'react';
import { create } from 'zustand';

import type { TicketSummary } from '@/features/support/support';
import { fetchMyTickets, watchSupport } from '@/lib/support';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';

/** The member's tickets (memory only: the server keeps them), for the list, the dot in Réglages and the banner. */
export const useSupportStore = create<{ tickets?: TicketSummary[] }>(() => ({}));

export async function reloadTickets(): Promise<void> {
  try {
    useSupportStore.setState({ tickets: await fetchMyTickets() });
  } catch {
    // Kept as it was; the next change or opening reads again.
  }
}

/**
 * Keeps the tickets fresh without polling: read once signed in, then at each new message (Realtime) and when the
 * channel (re)joins. Mounted once, by AlertsCenter. Without a project (demo), the device's tickets.
 */
export function useSupportLive() {
  const uid = useAppStore((s) => s.sync?.uid);
  useEffect(() => {
    if (supabase && !uid) {
      useSupportStore.setState({ tickets: undefined });
      return;
    }
    return watchSupport(uid ?? 'demo', () => void reloadTickets());
  }, [uid]);
}
