import { demandLevels, peakDays } from '@/features/calendar/demand';

import { blockedDays, canTake, isoWeekday, loadsFromRequests, mergeLoads, rulesInForce } from '../capacity';

const NOW = Date.parse('2026-12-03T12:00:00Z');
const TODAY = '2026-12-03';
const PRO = '2027-01-03T00:00:00Z';
const D = '2026-12-20'; // a Sunday
const base = { unavailableDates: [] as string[], bookedDates: undefined };
const rules = { maxVisitsPerDay: 2, maxWalksPerDay: 3, weeklyOffDays: [], boardingGapDays: 0, minNoticeDays: 0 };

describe('agenda Pro capacity', () => {
  it('knows the weekdays', () => {
    expect(isoWeekday('2026-12-21')).toBe(1);
    expect(isoWeekday(D)).toBe(7);
  });

  it('free sitter: any mission takes the day; rules ignored without Pro', () => {
    const s = { ...base, dayLoads: { [D]: { boarding: false, visits: 1, walks: 0 } }, agendaRules: rules };
    expect(rulesInForce(s, NOW).pro).toBe(false);
    expect(canTake(s, [D], { service: 'homeVisits' }, TODAY, NOW)).toBe(false);
    expect(canTake(s, ['2026-12-21'], { service: 'homeVisits' }, TODAY, NOW)).toBe(true);
  });

  it('Pro: visits and walks up to capacity, never a stay on a busy day', () => {
    const s = { ...base, proUntil: PRO, agendaRules: rules, dayLoads: { [D]: { boarding: false, visits: 1, walks: 2 } } };
    expect(canTake(s, [D], { service: 'homeVisits' }, TODAY, NOW)).toBe(true);
    expect(canTake({ ...s, dayLoads: { [D]: { boarding: false, visits: 2, walks: 0 } } }, [D], { service: 'homeVisits' }, TODAY, NOW)).toBe(false);
    expect(canTake(s, [D], { service: 'dogWalking', units: 1 }, TODAY, NOW)).toBe(true);
    expect(canTake(s, [D], { service: 'dogWalking', units: 2 }, TODAY, NOW)).toBe(false);
    expect(canTake(s, [D], { service: 'boarding' }, TODAY, NOW)).toBe(false);
    expect(canTake({ ...s, dayLoads: { [D]: { boarding: true, visits: 0, walks: 0 } } }, [D], { service: 'homeVisits' }, TODAY, NOW)).toBe(false);
  });

  it('Pro: days off, notice and the pause between stays', () => {
    const s = { ...base, proUntil: PRO, agendaRules: { ...rules, weeklyOffDays: [7], minNoticeDays: 3, boardingGapDays: 2 }, dayLoads: { '2026-12-10': { boarding: true, visits: 0, walks: 0 } } };
    expect(canTake(s, [D], { service: 'homeVisits' }, TODAY, NOW)).toBe(false); // Sunday off
    expect(canTake(s, ['2026-12-05'], { service: 'homeVisits' }, TODAY, NOW)).toBe(false); // notice
    expect(canTake(s, ['2026-12-07'], { service: 'homeVisits' }, TODAY, NOW)).toBe(true);
    expect(canTake(s, ['2026-12-11', '2026-12-12'], { service: 'boarding' }, TODAY, NOW)).toBe(false); // pause
    expect(canTake(s, ['2026-12-11'], { service: 'homeVisits' }, TODAY, NOW)).toBe(true); // no pause for visits
    expect(canTake(s, ['2026-12-15', '2026-12-16'], { service: 'boarding' }, TODAY, NOW)).toBe(true);
    const blocked = blockedDays(s, { service: 'boarding' }, TODAY, 30, NOW);
    expect(['2026-12-03', '2026-12-05', '2026-12-08', '2026-12-10', '2026-12-12', D].every((d) => blocked.has(d))).toBe(true);
    expect(blocked.has('2026-12-07')).toBe(false);
    expect(blockedDays(s, { service: 'homeVisits' }, TODAY, 30, NOW).has('2026-12-12')).toBe(false);
  });

  it('counts this device’s own locked requests and merges them with the server', () => {
    const local = loadsFromRequests([
      { status: 'locked', lockedSitterId: 'x', startDate: D, days: 2, service: 'dogWalking' },
      { status: 'locked', lockedSitterId: 'x', startDate: D, days: 2, service: 'homeVisits' },
      { status: 'locked', lockedSitterId: 'x', startDate: D, days: 1, service: 'homeVisits', remote: true },
    ]);
    expect(local.x[D]).toEqual({ boarding: false, visits: 1, walks: 2 });
    expect(local.x['2026-12-21']).toEqual({ boarding: false, visits: 1, walks: 0 });
    expect(mergeLoads({ x: { [D]: { boarding: false, visits: 1, walks: 0 } } }, local).x[D]).toEqual({ boarding: false, visits: 2, walks: 2 });
  });
});

describe('demand map', () => {
  it('levels relative to the area, busiest days first', () => {
    const levels = demandLevels({ a: 1, b: 1, c: 2, d: 6, e: 0 });
    expect(levels).toEqual({ a: 1, b: 1, c: 2, d: 3 });
    expect(peakDays(levels)).toEqual(['d']);
    expect(demandLevels({})).toEqual({});
  });
});

describe('loadsFromRequests and an early end', () => {
  it('counts no day after the mission ended', () => {
    const r = { status: 'locked' as const, lockedSitterId: 's1', startDate: '2026-12-20', days: 6, service: 'boarding' as const };
    expect(Object.keys(loadsFromRequests([{ ...r, missionEndedAt: '2026-12-22T15:00:00' }]).s1)).toEqual(['2026-12-20', '2026-12-21', '2026-12-22']);
    expect(loadsFromRequests([{ ...r, missionEndedAt: '2026-12-11T10:00:00' }]).s1).toBeUndefined();
  });
});
