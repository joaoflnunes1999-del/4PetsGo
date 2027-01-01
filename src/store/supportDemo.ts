import { create } from 'zustand';

import { TICKETS_PER_DAY, type SupportKind, type TicketMessage, type TicketSummary, type TicketThread } from '@/features/support/support';

type DemoTicket = TicketSummary & { messages: TicketMessage[] };
type State = {
  tickets: DemoTicket[];
  create: (kind: SupportKind, body: string, missionId: string | null) => { ok: true; id: string; number: number } | { ok: false; limit: boolean; error: string };
  list: () => TicketSummary[];
  thread: (id: string) => TicketThread | undefined;
  reply: (id: string, body: string) => string | undefined;
};

/**
 * Tickets without a Supabase project (demo, E2E): kept in memory for the session, same rules as the server (numbers
 * from 1001, 2 new tickets a day, a closed ticket takes no answer). Nobody answers them.
 */
export const useSupportDemo = create<State>((set, get) => ({
  tickets: [],
  create: (kind, body, missionId) => {
    const today = new Date().toISOString().slice(0, 10);
    if (get().tickets.filter((t) => t.created_at.slice(0, 10) === today).length >= TICKETS_PER_DAY) {
      return { ok: false, limit: true, error: 'Trop de requêtes. Réessayez dans un instant.' };
    }
    const now = new Date().toISOString();
    const number = 1001 + get().tickets.length;
    const id = `demo-${number}`;
    const t: DemoTicket = {
      id,
      number,
      kind,
      status: 'open',
      mission_id: missionId,
      mission_start: null,
      created_at: now,
      updated_at: now,
      closed_at: null,
      last_support_at: null,
      member_read_at: now,
      messages: [{ id: 1, author: 'member', body: body.trim(), at: now }],
    };
    set({ tickets: [t, ...get().tickets] });
    return { ok: true, id, number };
  },
  list: () => get().tickets.map(({ messages: _m, ...t }) => t),
  thread: (id) => {
    const t = get().tickets.find((x) => x.id === id);
    if (!t) return undefined;
    return { ...t, other_handle: null, include_chat: false, has_screenshot: false };
  },
  reply: (id, body) => {
    const t = get().tickets.find((x) => x.id === id);
    if (!t) return 'Ce signalement n’existe plus.';
    if (t.status === 'closed') return 'Ce signalement est traité. Pour un nouveau problème, envoyez un autre signalement.';
    const now = new Date().toISOString();
    const next = { ...t, status: 'open' as const, updated_at: now, messages: [...t.messages, { id: t.messages.length + 1, author: 'member' as const, body: body.trim(), at: now }] };
    set({ tickets: get().tickets.map((x) => (x.id === id ? next : x)) });
    return undefined;
  },
}));
