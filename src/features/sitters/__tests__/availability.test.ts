import type { SitterProfile } from '@/domain/types';
import { bookedDaysBySitter, holidayPeriods, missionsOnDay, takenDays, withBookings, withMissionEnds } from '../availability';
import { busyDays, isAvailableOn } from '../ranking';

describe('sitter availability', () => {
  const locked = { status: 'locked' as const, lockedSitterId: 's1', startDate: '2026-12-20', days: 3, service: 'boarding' as const };
  it('takes the days of locked missions, never open ones', () => {
    const booked = bookedDaysBySitter([locked, { ...locked, status: 'open', lockedSitterId: undefined, startDate: '2026-12-01' }], { s2: ['2026-12-24'] });
    expect(booked).toEqual({ s1: ['2026-12-20', '2026-12-21', '2026-12-22'], s2: ['2026-12-24'] });
    expect(bookedDaysBySitter([{ ...locked, service: 'dogWalking', days: 4 }])).toEqual({ s1: ['2026-12-20'] });
  });

  it('hides a sitter whose holidays or missions overlap the dates', () => {
    const sitter = { id: 's1', unavailableDates: ['2026-12-31'] } as SitterProfile;
    const [s] = withBookings([sitter], bookedDaysBySitter([locked]));
    expect(isAvailableOn(s, ['2026-12-18', '2026-12-19'])).toBe(true);
    expect(isAvailableOn(s, ['2026-12-21'])).toBe(false);
    expect(isAvailableOn(s, ['2026-12-31'])).toBe(false);
    expect([...busyDays(s)].sort()).toEqual(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-31']);
  });
});

describe('agenda details', () => {
  it('groups upcoming holidays into periods', () => {
    expect(holidayPeriods(['2026-12-09', '2026-12-07', '2026-12-08', '2026-12-20', '2026-11-01'], '2026-12-02')).toEqual([
      { start: '2026-12-07', end: '2026-12-09' },
      { start: '2026-12-20', end: '2026-12-20' },
    ]);
    expect(holidayPeriods([], '2026-12-02')).toEqual([]);
  });
  it('finds the missions covering a day', () => {
    const r = (id: string, startDate: string, days: number, status: 'locked' | 'open' = 'locked', lockedSitterId = 's1') =>
      ({ id, status, lockedSitterId, startDate, days, service: 'boarding' as const });
    const list = [r('a', '2026-12-03', 3), r('b', '2026-12-05', 2, 'open'), r('c', '2026-12-05', 1, 'locked', 's2')];
    expect(missionsOnDay(list, 's1', '2026-12-05').map((x) => x.id)).toEqual(['a']);
    expect(missionsOnDay(list, 's1', '2026-12-06')).toEqual([]);
  });
});

describe('a mission ended early frees its days', () => {
  const stay: { id: string; status: 'locked'; lockedSitterId: string; startDate: string; days: number; service: 'boarding'; missionEndedAt?: string } = {
    id: 'r1',
    status: 'locked',
    lockedSitterId: 's1',
    startDate: '2026-12-20',
    days: 6,
    service: 'boarding',
  };
  it('keeps every day while the mission runs', () => {
    expect(takenDays(stay)).toEqual(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']);
  });
  it('frees the days after the pick-up (dog back on the 22nd)', () => {
    expect(takenDays({ ...stay, missionEndedAt: '2026-12-22T15:00:00' })).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
    expect(bookedDaysBySitter([{ ...stay, missionEndedAt: '2026-12-22T15:00:00' }]).s1).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
  });
  it('frees them all when settled before it began (11 Dec)', () => {
    expect(takenDays({ ...stay, missionEndedAt: '2026-12-11T10:00:00' })).toEqual([]);
    expect(bookedDaysBySitter([{ ...stay, missionEndedAt: '2026-12-11T10:00:00' }]).s1).toBeUndefined();
    expect(missionsOnDay([{ ...stay, missionEndedAt: '2026-12-11T10:00:00' }], 's1', '2026-12-21')).toEqual([]);
  });
  it('a mission completed in its chat (this device) tells its request', () => {
    const [r] = withMissionEnds([stay], { r1: { status: 'completed', endedAt: '2026-12-22T15:00:00' } });
    expect(r.missionEndedAt).toBe('2026-12-22T15:00:00');
    expect(withMissionEnds([stay], { r1: { status: 'in_progress' } })[0]).toBe(stay);
  });
});
