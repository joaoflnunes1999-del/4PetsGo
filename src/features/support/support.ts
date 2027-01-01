/**
 * Support desk (founder's request of 31/12/2026, mock-ups approved): what the member sees of their tickets, and the
 * app errors sent to the admin. Pure and tested; the server decides numbers, limits and facts.
 */

export type SupportKind = 'bug' | 'payment' | 'mission' | 'member' | 'other';
export type TicketStatus = 'open' | 'answered' | 'closed';

/** The kinds, in the order of the sheet (French, translated at display). */
export const SUPPORT_KINDS: { kind: SupportKind; label: string; icon: string }[] = [
  { kind: 'bug', label: 'Bug', icon: 'alert-circle' },
  { kind: 'payment', label: 'Paiement', icon: 'credit-card' },
  { kind: 'mission', label: 'Mission', icon: 'calendar' },
  { kind: 'member', label: 'Comportement d’un membre', icon: 'user' },
  { kind: 'other', label: 'Autre', icon: 'more-horizontal' },
];
export const kindLabel = (k: string) => SUPPORT_KINDS.find((x) => x.kind === k)?.label ?? 'Autre';

/** « Envoyé », « Réponse du support », « Traité ». */
export const STATUS_LABELS: Record<TicketStatus, string> = { open: 'Envoyé', answered: 'Réponse du support', closed: 'Traité' };

export const TICKET_MAX = 2000;
/** New tickets a day, as the server counts them (private.rate_limit_rules `support_ticket`). */
export const TICKETS_PER_DAY = 2;

export type TicketSummary = {
  id: string;
  number: number;
  kind: SupportKind;
  status: TicketStatus;
  mission_id: string | null;
  mission_start: string | null;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  last_support_at: string | null;
  member_read_at: string | null;
};
export type TicketMessage = { id: number; author: 'member' | 'support'; body: string; at: string };
export type TicketThread = Omit<TicketSummary, 'updated_at' | 'last_support_at' | 'member_read_at'> & {
  other_handle: string | null;
  include_chat: boolean;
  has_screenshot: boolean;
  messages: TicketMessage[];
};

/** A reply of the support not read yet. */
export const isUnread = (t: Pick<TicketSummary, 'last_support_at' | 'member_read_at'>) =>
  !!t.last_support_at && (!t.member_read_at || t.member_read_at < t.last_support_at);
export const unreadCount = (list: TicketSummary[]) => list.filter(isUnread).length;

/** Can this draft be sent? */
export const canSend = (kind: SupportKind | undefined, body: string) => !!kind && body.trim().length > 0 && body.length <= TICKET_MAX;

/** Was a refusal the daily limit of new tickets? (HTTP 429 RATE_LIMITED with the bucket name in details) */
export const isTicketLimit = (error: { code?: string; message?: string; details?: string } | null | undefined) =>
  !!error && (error.code === 'RATE_LIMITED' || `${error.message ?? ''}`.includes('RATE_LIMITED')) && `${error.details ?? error.message ?? ''}`.includes('support_ticket');

/** « 28/12 » from an ISO date. */
export const dm = (iso: string | null | undefined) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');

// ---- App errors ----------------------------------------------------------------------------------------------------
/**
 * Which errors leave the device: never twice the same in 10 minutes, at most 10 a session, never an empty one, never
 * the network or the limiter (they are not bugs). `sent` maps a message to when it left.
 */
export type ErrorGate = { sent: Map<string, number>; total: number };
export const newErrorGate = (): ErrorGate => ({ sent: new Map(), total: 0 });
const NOT_A_BUG = /network request failed|failed to fetch|load failed|networkerror|trop de requêtes|rate_limited|aborterror|the operation was aborted/i;

export function shouldReport(gate: ErrorGate, message: string, now: number): boolean {
  const key = message.trim().slice(0, 300);
  if (!key || NOT_A_BUG.test(key) || gate.total >= 10) return false;
  const last = gate.sent.get(key);
  if (last !== undefined && now - last < 10 * 60_000) return false;
  gate.sent.set(key, now);
  gate.total += 1;
  return true;
}

/** The first line of an error, without the stack (the server removes e-mails and long numbers again). */
export function errorText(e: unknown): string {
  const raw = e instanceof Error ? `${e.name}: ${e.message}` : typeof e === 'string' ? e : (() => {
    try {
      return JSON.stringify(e) ?? '';
    } catch {
      return String(e);
    }
  })();
  return raw.split('\n')[0].slice(0, 300);
}

/** The screen an error happened on, without ids (« /request/:id »). */
export const screenOf = (path: string) =>
  path.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ':id').replace(/\/(pet|sitter|request|mission|animal|support)_?[A-Za-z0-9-]{6,}/g, '/$1/:id').slice(0, 120);
