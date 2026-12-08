import type { ChatMessage } from '@/features/chat/types';

import { buildInbox, missionChatWith, previewOf } from '../inbox';

const msg = (id: string, createdAt: string, patch: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  from: 'owner',
  kind: 'text',
  body: `m${id}`,
  createdAt,
  ...patch,
});

describe('inbox', () => {
  it('previews text, photos and documents', () => {
    expect(previewOf(undefined)).toBe('Nouvelle conversation');
    expect(previewOf(msg('1', 'x', { body: ' Bonjour\n  Inès ' }))).toBe('Bonjour Inès');
    expect(previewOf(msg('2', 'x', { kind: 'file', body: undefined, file: { name: 'a.jpg', mime: 'image/jpeg', uri: 'u' } }))).toBe('Photo');
    expect(previewOf(msg('3', 'x', { kind: 'file', body: undefined, file: { name: 'a.pdf', mime: 'application/pdf', uri: 'u' } }))).toBe('Document');
  });

  it('sorts by last activity and skips system events in the preview', () => {
    const inbox = buildInbox([
      { key: 'old', kind: 'mission', messages: [msg('1', '2026-11-01T10:00:00Z')] },
      {
        key: 'new',
        kind: 'mission',
        messages: [msg('2', '2026-11-02T10:00:00Z', { body: 'Salut' }), msg('3', '2026-11-03T10:00:00Z', { kind: 'event', from: 'system', body: 'Mission confirmée' })],
      },
      { key: 'empty', kind: 'mission', messages: [] },
    ]);
    expect(inbox.map((e) => e.key)).toEqual(['new', 'old', 'empty']);
    expect(inbox[0].preview).toBe('Salut');
    expect(inbox[2].preview).toBe('Nouvelle conversation');
  });
});

describe('messages only inside a confirmed mission', () => {
  const requests = [
    { id: 'old', lockedSitterId: 's1', startDate: '2026-11-01' },
    { id: 'live', lockedSitterId: 's1', startDate: '2026-10-01' },
    { id: 'open', startDate: '2026-12-01' },
    { id: 'other', lockedSitterId: 's2', startDate: '2026-12-01' },
  ];
  it('opens the active mission chat first, then the latest one', () => {
    expect(missionChatWith('s1', requests, { old: { status: 'completed' }, live: { status: 'in_progress' } })).toBe('live');
    expect(missionChatWith('s1', requests, { old: { status: 'completed' }, live: { status: 'completed' } })).toBe('old');
  });
  it('gives nothing without a confirmed mission', () => {
    expect(missionChatWith('s1', requests, {})).toBeUndefined();
    expect(missionChatWith('s3', requests, { other: { status: 'confirmed' } })).toBeUndefined();
  });
});
