import type { SitterProfile } from '@/domain/types';
import { bookedDaysBySitter, withBookings } from '../availability';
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
