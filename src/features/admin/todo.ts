/**
 * The admin's « À faire » (founder's request of 31/12/2026, mock-ups approved): alerts written by the server, the
 * members' tickets with their pre-analysis, the app errors and the founder's own tasks. French only (admin). Pure and
 * tested.
 */
import { formatMoney } from '@/features/pricing/pricing';
import { kindLabel } from '@/features/support/support';

export type AdminAlert = {
  id: number;
  kind: 'gift_lost' | 'gift_ending' | 'payment_failed';
  member_id: string | null;
  handle: string | null;
  data: Record<string, unknown>;
  note: string | null;
  created_at: string;
};
export type TodoTicket = {
  id: string;
  number: number;
  kind: string;
  status: 'open' | 'answered' | 'closed';
  handle: string | null;
  role: 'owner' | 'sitter' | null;
  mission_start: string | null;
  excerpt: string;
  has_screenshot: boolean;
  include_chat: boolean;
  created_at: string;
  updated_at: string;
  flags: Flag[] | null;
};
export type TodoBug = {
  fingerprint: string;
  message: string;
  screen: string | null;
  app_version: string | null;
  platform: string | null;
  hits: number;
  members: number;
  first_at: string;
  last_at: string;
};
export type TodoTask = { id: number; title: string; due_on: string | null; done_at: string | null };
export type AdminTodo = {
  alerts: AdminAlert[];
  checks: { documents: number; individuals: number };
  tickets: TodoTicket[];
  answered: number;
  bugs: TodoBug[];
  tasks: TodoTask[];
};
export type Flag = { level: 'red' | 'gold'; text: string };
export type Facts = { flags?: Flag[]; rows?: { label: string; value: string }[]; timeline?: { at: string; text: string }[]; at?: string };
export type AdminTicket = {
  id: string;
  number: number;
  kind: string;
  status: 'open' | 'answered' | 'closed';
  facts: Facts;
  admin_note: string | null;
  handle: string | null;
  role: 'owner' | 'sitter' | null;
  about_handle: string | null;
  mission_id: string | null;
  mission_start: string | null;
  other_handle: string | null;
  screenshot_path: string | null;
  include_chat: boolean;
  created_at: string;
  closed_at: string | null;
  messages: { id: number; author: 'member' | 'support'; body: string; at: string }[];
  chat: { at: string; handle: string; body: string | null; file: string | null }[] | null;
};

/** The red count of the tab: alerts, things to check, tickets waiting for the support, open bugs, tasks due today or late. */
export function todoCount(t: AdminTodo | undefined, today = new Date().toISOString().slice(0, 10)): number {
  if (!t) return 0;
  const checks = (t.checks.documents > 0 ? 1 : 0) + (t.checks.individuals > 0 ? 1 : 0);
  const due = t.tasks.filter((k) => !k.done_at && k.due_on && k.due_on <= today).length;
  return t.alerts.length + checks + t.tickets.filter((k) => k.status === 'open').length + t.bugs.length + due;
}
export const subCounts = (t: AdminTodo | undefined) => ({
  alerts: t ? t.alerts.length + (t.checks.documents > 0 ? 1 : 0) + (t.checks.individuals > 0 ? 1 : 0) : 0,
  reports: t?.tickets.filter((k) => k.status === 'open').length ?? 0,
  bugs: t?.bugs.length ?? 0,
  tasks: t?.tasks.filter((k) => !k.done_at).length ?? 0,
});

export const dmy = (iso: string | null | undefined) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
const dm = (iso: string | null | undefined) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const planName = (k: unknown) => (k === 'pro' ? 'Plus' : 'Club');

/** Title and line of an alert (« Compte supprimé » · « @Julie41 a supprimé son compte. Club offert jusqu’au … »). */
export function alertText(a: AdminAlert, now = new Date()): { title: string; body: string } {
  const who = a.handle ? `@${a.handle}` : 'Un membre';
  const d = a.data;
  switch (a.kind) {
    case 'gift_lost':
      return {
        title: 'Compte supprimé',
        body: `${who} a supprimé son compte. ${planName(d.kind)} offert jusqu’au ${dmy(String(d.ends_at ?? ''))}${d.months ? ` (${d.months} mois)` : ''}.`,
      };
    case 'gift_ending': {
      const days = Math.max(0, Math.ceil((new Date(String(d.ends_at)).getTime() - now.getTime()) / 86_400_000));
      return {
        title: `${planName(d.kind)} offert : fin ${days === 0 ? 'aujourd’hui' : days === 1 ? 'demain' : `dans ${days} jours`}`,
        body: `${who} · ${planName(d.kind)} offert jusqu’au ${dmy(String(d.ends_at ?? ''))}.`,
      };
    }
    case 'payment_failed': {
      const amount = typeof d.amount_cents === 'number' ? formatMoney(d.amount_cents, d.currency === 'CHF' ? 'CHF' : 'EUR') : '';
      return {
        title: d.kind === 'refund' ? 'Remboursement en échec' : 'Virement en échec',
        body: `${amount}${d.error ? ` · ${String(d.error)}` : ''}. Stripe a essayé 10 fois.`,
      };
    }
  }
}

/** « @Sofia_P (Propriétaire) · mission du 28/12 · capture jointe ». */
export function ticketLine(t: Pick<TodoTicket, 'handle' | 'role' | 'mission_start' | 'has_screenshot' | 'include_chat'>): string {
  const parts = [`@${t.handle ?? 'membre'}${t.role ? ` (${t.role === 'sitter' ? 'Pet Sitter' : 'Propriétaire'})` : ''}`];
  if (t.mission_start) parts.push(`mission du ${dm(t.mission_start)}`);
  if (t.include_chat) parts.push('conversation jointe');
  if (t.has_screenshot) parts.push('capture jointe');
  return parts.join(' · ');
}
export const ticketTitle = (t: Pick<TodoTicket, 'kind' | 'number'>) => `${kindLabel(t.kind)} · n° ${t.number}`;

/** « 37 fois · 12 membres · version 20261231 · iPhone et web ». */
export function bugLine(b: TodoBug): string {
  const platform = b.platform === 'plusieurs' ? 'plusieurs appareils' : b.platform === 'ios' ? 'iPhone' : b.platform === 'android' ? 'Android' : b.platform === 'web' ? 'web' : '';
  return [`${b.hits} fois`, `${b.members} membre${b.members > 1 ? 's' : ''}`, b.app_version ? `version ${b.app_version}` : '', platform].filter(Boolean).join(' · ');
}
export const bugTitle = (b: TodoBug) => `${b.message.split(':')[0].slice(0, 40)}${b.screen ? ` dans « ${b.screen} »` : ''}`;

/** The admin reads dates in French time. */
export function frTime(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).format(new Date(iso)).replace(' ', ' · ');
}
