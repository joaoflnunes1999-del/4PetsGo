import type { ChatMessage } from '@/features/chat/types';

/** Who a direct conversation is with. Phase 1: Pet Sitters only; owners join with Supabase profiles. */
export type PeerKind = 'sitter' | 'owner';

/** Direct conversation (outside a mission), keyed by the other member's id. */
export type DirectChat = { peerId: string; peerKind: PeerKind; messages: ChatMessage[] };

export type InboxSource = { key: string; kind: 'mission' | 'direct'; messages: ChatMessage[] };

export type InboxEntry = { key: string; kind: 'mission' | 'direct'; preview: string; at?: string };

/** Short preview of a message, as in WhatsApp's list ("Photo", "Document", or the text). */
export function previewOf(m?: ChatMessage): string {
  if (!m) return 'Nouvelle conversation';
  if (m.file) return m.file.mime.startsWith('image/') ? 'Photo' : 'Document';
  return (m.body ?? '').replace(/\s+/g, ' ').trim() || 'Message';
}

/** Conversations, most recent first; the last real message (not a system event) gives the preview. */
export function buildInbox(sources: InboxSource[]): InboxEntry[] {
  return sources
    .map((s) => {
      const last = s.messages[s.messages.length - 1];
      const lastSpoken = [...s.messages].reverse().find((m) => m.kind === 'text' || m.kind === 'file');
      return { key: s.key, kind: s.kind, preview: previewOf(lastSpoken ?? last), at: last?.createdAt };
    })
    .sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''));
}

/**
 * Members can only write to each other inside a confirmed mission (founder's decision, 02/12/2026): the chat of
 * the most recent confirmed mission with this Pet Sitter (an active one first), or undefined. Mission chats only
 * exist once the mission is confirmed (and the server refuses messages otherwise).
 */
export function missionChatWith(
  sitterId: string,
  requests: { id: string; lockedSitterId?: string; startDate: string }[],
  chats: Record<string, { status: string }>,
): string | undefined {
  const withChat = requests.filter((r) => r.lockedSitterId === sitterId && chats[r.id]);
  const active = withChat.filter((r) => chats[r.id].status !== 'completed');
  const pick = (list: typeof withChat) => [...list].sort((a, b) => b.startDate.localeCompare(a.startDate))[0]?.id;
  return pick(active) ?? pick(withChat);
}
