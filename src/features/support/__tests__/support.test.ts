import { canSend, errorText, isTicketLimit, isUnread, newErrorGate, screenOf, shouldReport, unreadCount } from '../support';

describe('support tickets', () => {
  it('counts the replies not read yet', () => {
    const t = (last: string | null, read: string | null) => ({ last_support_at: last, member_read_at: read }) as never;
    expect(isUnread(t(null, null))).toBe(false);
    expect(isUnread(t('2027-01-01T10:00:00Z', null))).toBe(true);
    expect(isUnread(t('2027-01-01T10:00:00Z', '2027-01-01T09:00:00Z'))).toBe(true);
    expect(isUnread(t('2027-01-01T10:00:00Z', '2027-01-01T11:00:00Z'))).toBe(false);
    expect(unreadCount([t('2027-01-01T10:00:00Z', null), t(null, null)])).toBe(1);
  });
  it('sends only a kind and some words', () => {
    expect(canSend(undefined, 'x')).toBe(false);
    expect(canSend('bug', '   ')).toBe(false);
    expect(canSend('bug', 'Écran blanc')).toBe(true);
    expect(canSend('bug', 'x'.repeat(2001))).toBe(false);
  });
  it('recognises the daily limit of new tickets only', () => {
    expect(isTicketLimit({ code: 'RATE_LIMITED', details: 'support_ticket' })).toBe(true);
    expect(isTicketLimit({ code: 'RATE_LIMITED', details: 'support_reply' })).toBe(false);
    expect(isTicketLimit({ message: 'NOT_FOUND' })).toBe(false);
  });
});

describe('app errors', () => {
  it('never sends the same error twice in 10 minutes, nor more than 10', () => {
    const g = newErrorGate();
    expect(shouldReport(g, 'TypeError: x', 0)).toBe(true);
    expect(shouldReport(g, 'TypeError: x', 60_000)).toBe(false);
    expect(shouldReport(g, 'TypeError: x', 11 * 60_000)).toBe(true);
    for (let i = 0; i < 20; i++) shouldReport(g, `E${i}`, 0);
    expect(g.total).toBe(10);
    expect(shouldReport(g, 'Other', 0)).toBe(false);
  });
  it('skips network failures and the limiter', () => {
    const g = newErrorGate();
    expect(shouldReport(g, 'TypeError: Failed to fetch', 0)).toBe(false);
    expect(shouldReport(g, 'Trop de requêtes. Réessayez dans un instant.', 0)).toBe(false);
    expect(shouldReport(g, '   ', 0)).toBe(false);
  });
  it('keeps the first line and the screen without ids', () => {
    expect(errorText(new TypeError('a\nstack'))).toBe('TypeError: a');
    expect(screenOf('/request/123e4567-e89b-12d3-a456-426614174000')).toBe('/request/:id');
  });
});
