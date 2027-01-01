import { alertText, bugLine, bugTitle, subCounts, ticketLine, todoCount, type AdminTodo } from '../todo';

const todo = (over: Partial<AdminTodo> = {}): AdminTodo => ({
  alerts: [],
  checks: { documents: 0, individuals: 0 },
  tickets: [],
  answered: 0,
  bugs: [],
  tasks: [],
  ...over,
});

describe('admin « À faire »', () => {
  it('counts alerts, checks, open tickets, bugs and tasks due', () => {
    expect(todoCount(undefined)).toBe(0);
    const t = todo({
      alerts: [{ id: 1 } as never],
      checks: { documents: 2, individuals: 0 },
      tickets: [{ id: 'a', status: 'open' } as never, { id: 'b', status: 'open' } as never, { id: 'c', status: 'answered' } as never],
      bugs: [{ fingerprint: 'x' } as never],
      tasks: [
        { id: 1, title: 'a', due_on: '2027-01-01', done_at: null },
        { id: 2, title: 'b', due_on: '2027-02-01', done_at: null },
        { id: 3, title: 'c', due_on: '2026-12-01', done_at: '2026-12-02' },
      ],
    });
    expect(todoCount(t, '2027-01-05')).toBe(1 + 1 + 2 + 1 + 1);
    expect(subCounts(t)).toEqual({ alerts: 2, reports: 2, bugs: 1, tasks: 2 });
  });
  it('says what an alert is about', () => {
    expect(alertText({ id: 1, kind: 'gift_lost', member_id: null, handle: 'Julie41', note: null, created_at: '', data: { kind: 'club', months: 6, ends_at: '2027-03-12T10:00:00Z' } }).body).toBe(
      '@Julie41 a supprimé son compte. Club offert jusqu’au 12/03/2027 (6 mois).',
    );
    expect(
      alertText({ id: 2, kind: 'gift_ending', member_id: null, handle: 'Marc', note: null, created_at: '', data: { kind: 'pro', ends_at: '2027-01-08T12:00:00Z' } }, new Date('2027-01-01T12:00:00Z'))
        .title,
    ).toBe('Plus offert : fin dans 7 jours');
    expect(alertText({ id: 3, kind: 'payment_failed', member_id: null, handle: null, note: null, created_at: '', data: { kind: 'refund', amount_cents: 4500, currency: 'EUR', error: 'x' } }).title).toBe(
      'Remboursement en échec',
    );
  });
  it('describes tickets and bugs in one line', () => {
    expect(ticketLine({ handle: 'Sofia_P', role: 'owner', mission_start: '2026-12-28', has_screenshot: true, include_chat: false })).toBe(
      '@Sofia_P (Propriétaire) · mission du 28/12 · capture jointe',
    );
    const b = { fingerprint: 'f', message: 'TypeError: x is undefined', screen: '/pay', app_version: '20261231', platform: 'plusieurs', hits: 37, members: 12, first_at: '', last_at: '' };
    expect(bugLine(b)).toBe('37 fois · 12 membres · version 20261231 · plusieurs appareils');
    expect(bugTitle(b)).toBe('TypeError dans « /pay »');
  });
});
