import type { WalkUpdate } from '../types';
import { walkClock, walkMinutes, walkProgress } from '../walkUpdates';

const w = (index: number, sentAt: string): WalkUpdate => ({ index, pee: true, poo: false, mood: 'calm', dogs: 'none', sentAt, rewardPoints: 7 });
const base = { status: 'in_progress' as const, startedAt: '2026-12-05T10:00:00Z', walkUpdates: [] as WalkUpdate[], walksTotal: 3 };

describe('Walk Update progress', () => {
  it('starts with the first walk, timed from the start of the mission', () => {
    expect(walkProgress(base)).toEqual({ next: 1, total: 3, since: '2026-12-05T10:00:00Z' });
  });
  it('then the next walk, timed from the last update', () => {
    expect(walkProgress({ ...base, walkUpdates: [w(1, '2026-12-05T10:30:00Z')] })).toEqual({ next: 2, total: 3, since: '2026-12-05T10:30:00Z' });
  });
  it('nothing to send: every walk done, mission ending, not started, or not a walk', () => {
    expect(walkProgress({ ...base, walksTotal: 1, walkUpdates: [w(1, '2026-12-05T10:30:00Z')] })).toBeUndefined();
    expect(walkProgress({ ...base, endRequestedAt: '2026-12-05T11:00:00Z' })).toBeUndefined();
    expect(walkProgress({ ...base, status: 'confirmed' as never })).toBeUndefined();
    expect(walkProgress({ ...base, walkUpdates: undefined })).toBeUndefined();
  });
  it('clock in minutes and seconds, hidden after 4 hours', () => {
    const since = '2026-12-05T10:00:00Z';
    expect(walkClock(since, Date.parse('2026-12-05T10:12:05Z'))).toBe('12:05');
    expect(walkClock(since, Date.parse('2026-12-05T15:00:00Z'))).toBeUndefined();
    expect(walkMinutes(since, Date.parse('2026-12-05T10:25:59Z'))).toBe(25);
    expect(walkMinutes(since, Date.parse('2026-12-06T10:00:00Z'))).toBeUndefined();
  });
});
