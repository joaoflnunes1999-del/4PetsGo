import type { ChatMessage } from '@/features/chat/types';

import { buildInbox, previewOf } from '../inbox';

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
      { key: 'old', kind: 'direct', messages: [msg('1', '2026-11-01T10:00:00Z')] },
      {
        key: 'new',
        kind: 'mission',
        messages: [msg('2', '2026-11-02T10:00:00Z', { body: 'Salut' }), msg('3', '2026-11-03T10:00:00Z', { kind: 'event', from: 'system', body: 'Mission confirmée' })],
      },
      { key: 'empty', kind: 'direct', messages: [] },
    ]);
    expect(inbox.map((e) => e.key)).toEqual(['new', 'old', 'empty']);
    expect(inbox[0].preview).toBe('Salut');
    expect(inbox[2].preview).toBe('Nouvelle conversation');
  });
});
