import { tickState } from '@/features/chat/types';

import { chatFromRows, type MissionRow } from '../missionRows';

const mission: MissionRow = {
  id: 'm1', request_id: '4PG-ABCDEF', owner_id: 'o', sitter_id: 's', status: 'in_progress',
  confirmed_at: '2026-12-02T10:00:00+00:00', started_at: '2026-12-03T09:00:00+00:00', ended_at: null, created_at: '2026-12-02T09:00:00+00:00',
};
const base = { messages: [], events: [], reviews: [], reads: [], fileUrls: {}, petName: 'Teddy' };

describe('mission chat from server rows', () => {
  it('is absent before the confirmation and when cancelled', () => {
    expect(chatFromRows({ ...base, mission: { ...mission, status: 'pending_payment' } })).toBeUndefined();
    expect(chatFromRows({ ...base, mission: { ...mission, status: 'cancelled' } })).toBeUndefined();
  });

  it('merges messages and events in time order, with the First Night card after the hand-over', () => {
    const chat = chatFromRows({
      ...base,
      mission,
      dropoffCode: '123456',
      pickupCode: '654321',
      messages: [
        { id: 'a', mission_id: 'm1', sender_id: 'o', body: 'Bonjour', attachment_path: null, attachment_name: null, attachment_mime: null, attachment_size: null, created_at: '2026-12-02T10:05:00+00:00' },
        { id: 'b', mission_id: 'm1', sender_id: 's', body: null, attachment_path: 'm1/x.jpg', attachment_name: 'x.jpg', attachment_mime: 'image/jpeg', attachment_size: 10, created_at: '2026-12-03T10:00:00+00:00' },
      ],
      events: [
        { id: 1, mission_id: 'm1', kind: 'confirmed', payload: {}, created_at: '2026-12-02T10:00:00+00:00' },
        { id: 2, mission_id: 'm1', kind: 'started', payload: {}, created_at: '2026-12-03T09:00:00+00:00' },
        { id: 3, mission_id: 'm1', kind: 'pickup_code_generated', payload: { reason: 'early_owner' }, created_at: '2026-12-03T11:00:00+00:00' },
        { id: 4, mission_id: 'm1', kind: 'photo_due', payload: {}, created_at: '2026-12-03T12:00:00+00:00' },
      ],
      fileUrls: { 'm1/x.jpg': 'https://signed/x.jpg' },
      reads: [{ mission_id: 'm1', member_id: 's', read_at: '2026-12-02T11:00:00+00:00' }],
    })!;
    expect(chat.messages.map((m) => `${m.from}:${m.kind}`)).toEqual([
      'system:event', 'owner:text', 'system:event', 'system:firstNight', 'sitter:file', 'system:event',
    ]);
    expect(chat.messages[2].body).toBe('Teddy a été remis au Pet Sitter · mission commencée');
    expect(chat.messages[4].file?.uri).toBe('https://signed/x.jpg');
    expect(chat.pickupReason).toBe('early_owner');
    expect(chat.pickupCode).toBe('654321');
    expect(chat.dropoffCode).toBe('123456');
    expect(chat.remote?.missionId).toBe('m1');
    expect(chat.readAt).toEqual({ sitter: '2026-12-02T11:00:00+00:00' });
    expect(chat.firstNight.status).toBe('pending');
  });

  it('maps the First Night Update and the reviews', () => {
    const chat = chatFromRows({
      ...base,
      mission: { ...mission, status: 'completed' },
      firstNight: { mission_id: 'm1', night: 'calm', morning: 'playful', comment: 'Très bien', photo_path: null, created_at: '2026-12-04T08:00:00+00:00' },
      events: [{ id: 9, mission_id: 'm1', kind: 'first_night_update', payload: { reward: 7 }, created_at: '2026-12-04T08:00:00+00:00' }],
      reviews: [{ mission_id: 'm1', author_role: 'owner', criteria: { care: 5 }, rating: '4.5', comment: null, created_at: '2026-12-06T08:00:00+00:00' }],
    })!;
    expect(chat.firstNight).toMatchObject({ status: 'answered', night: 'calm', morning: 'playful', rewardPoints: 7 });
    expect(chat.reviews?.owner?.rating).toBe(4.5);
    expect(chat.pickupCode).toBeUndefined(); // only during the mission
  });
});

describe('visits and walks without codes', () => {
  it('reads the end asked by the Pet Sitter and words the events without a hand-over', () => {
    const chat = chatFromRows({
      ...base,
      withoutCodes: true,
      mission: { ...mission, finish_requested_at: '2026-12-04T18:00:00+00:00', finish_reason: 'completed' },
      events: [
        { id: 1, mission_id: 'm1', kind: 'started', payload: null, created_at: '2026-12-03T09:00:00+00:00' },
        { id: 2, mission_id: 'm1', kind: 'end_requested', payload: { reason: 'completed' }, created_at: '2026-12-04T18:00:00+00:00' },
      ],
    })!;
    expect(chat.endRequestedAt).toBe('2026-12-04T18:00:00+00:00');
    expect(chat.endReason).toBe('completed');
    const texts = chat.messages.filter((m) => m.kind === 'event').map((m) => m.body);
    expect(texts).toEqual(['Le Pet Sitter a commencé la mission', 'Le Pet Sitter a terminé la mission · Fin de mission prévue']);
  });

  it('says when the mission ended by itself', () => {
    const chat = chatFromRows({
      ...base,
      withoutCodes: true,
      mission: { ...mission, status: 'completed' },
      events: [
        { id: 3, mission_id: 'm1', kind: 'completed', payload: null, created_at: '2026-12-06T18:23:00+00:00' },
        { id: 4, mission_id: 'm1', kind: 'auto_ended', payload: null, created_at: '2026-12-06T18:23:00+00:00' },
      ],
    })!;
    expect(chat.messages.map((m) => m.body)).toEqual(['Mission terminée', 'Terminée automatiquement 24 h après la fin indiquée par le Pet Sitter']);
  });
});

describe('Walk Updates', () => {
  it('shows each walk update as a card, with its photo, and no First Night Update', () => {
    const chat = chatFromRows({
      ...base,
      mission,
      withoutCodes: true,
      fileUrls: { 'm1/walk.jpg': 'https://signed/walk.jpg' },
      events: [{ id: 1, mission_id: 'm1', kind: 'started', payload: null, created_at: '2026-12-03T09:00:00+00:00' }],
      walk: {
        total: 2,
        updates: [
          {
            mission_id: 'm1', walk_index: 1, pee: true, poo: false, mood: 'playful', dogs: 'none', comment: 'Super',
            photo_path: 'm1/walk.jpg', duration_min: 22, reward: 7, created_at: '2026-12-03T09:25:00+00:00',
          },
        ],
      },
    })!;
    expect(chat.walksTotal).toBe(2);
    expect(chat.walkUpdates).toHaveLength(1);
    expect(chat.walkUpdates![0]).toMatchObject({ index: 1, pee: true, durationMin: 22, rewardPoints: 7, photo: { uri: 'https://signed/walk.jpg' } });
    expect(chat.messages.map((m) => m.kind)).toEqual(['event', 'walkUpdate']);
    expect(chat.messages[1].walkIndex).toBe(1);
  });

  it('a mission that is not a walk has no Walk Update', () => {
    const chat = chatFromRows({ ...base, mission })!;
    expect(chat.walkUpdates).toBeUndefined();
  });
});

describe('WhatsApp ticks', () => {
  it('turns blue once the other party read after the message', () => {
    const chat = { readAt: { sitter: '2026-12-02T11:00:00.5+00:00' } };
    expect(tickState(chat, 'owner', '2026-12-02T10:59:59.123+00:00')).toBe('read');
    expect(tickState(chat, 'owner', '2026-12-02T11:00:01+00:00')).toBe('sent');
    expect(tickState({}, 'owner', '2026-12-02T10:00:00+00:00')).toBe('sent');
  });
});

describe('tips', () => {
  it('shows the paid tip as a card and keeps it on the chat', () => {
    const chat = chatFromRows({
      ...base,
      mission: { ...mission, status: 'completed', ended_at: '2026-12-05T10:00:00+00:00' },
      events: [{ id: 12, mission_id: 'm1', kind: 'tip_paid', payload: { amount_cents: 1000, net_cents: 925, fee_cents: 75, currency: 'EUR' }, created_at: '2026-12-06T09:00:00+00:00' }],
    })!;
    expect(chat.messages.map((m) => `${m.from}:${m.kind}`)).toEqual(['owner:tip']);
    expect(chat.tip).toEqual({ amountCents: 1000, netCents: 925, feeCents: 75, currency: 'EUR', paidAt: '2026-12-06T09:00:00+00:00' });
    expect(chat.endedAt).toBe('2026-12-05T10:00:00+00:00');
  });
});
