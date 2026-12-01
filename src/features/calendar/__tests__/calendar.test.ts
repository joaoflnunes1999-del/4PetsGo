import { addDays, addHolidayRange, dayState, daysOf, monthGrid, rangeLength, selectDay, shiftMonth, toggleHoliday } from '../calendar';

describe('calendar', () => {
  it('lays a month out in Monday-first weeks', () => {
    const dec = monthGrid(2026, 12); // 1 Dec 2026 is a Tuesday
    expect(dec[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(dec.flat().filter(Boolean)).toHaveLength(31);
    expect(dec.every((w) => w.length === 7)).toBe(true);
    expect(monthGrid(2027, 2).flat().filter(Boolean)).toHaveLength(28);
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 });
  });

  it('picks a range like Airbnb, never across a blocked day', () => {
    const blocked = new Set(['2026-12-10']);
    let r = selectDay(undefined, '2026-12-05', { blocked });
    expect(r).toEqual({ start: '2026-12-05' });
    r = selectDay(r, '2026-12-08', { blocked });
    expect(r).toEqual({ start: '2026-12-05', end: '2026-12-08' });
    expect(rangeLength(r)).toBe(4);
    // A third tap starts again; a range over a blocked day restarts from the tapped day.
    expect(selectDay(r, '2026-12-12', { blocked })).toEqual({ start: '2026-12-12' });
    expect(selectDay({ start: '2026-12-08' }, '2026-12-12', { blocked })).toEqual({ start: '2026-12-12' });
    expect(selectDay({ start: '2026-12-08' }, '2026-12-03')).toEqual({ start: '2026-12-03' });
    expect(selectDay({ start: '2026-12-08' }, '2026-12-08')).toEqual({ start: '2026-12-08', end: '2026-12-08' });
    expect(selectDay({ start: '2026-12-01' }, '2027-01-15', { maxDays: 30 })).toEqual({ start: '2027-01-15' });
    expect(selectDay({ start: '2026-12-01' }, '2026-12-04', { single: true })).toEqual({ start: '2026-12-04' });
  });

  it('marks past, blocked and selected days', () => {
    const opts = { min: '2026-12-02', blocked: new Set(['2026-12-06']) };
    const range = { start: '2026-12-03', end: '2026-12-05' };
    expect(dayState('2026-12-01', range, opts).disabled).toBe(true);
    expect(dayState('2026-12-06', range, opts)).toMatchObject({ disabled: true, blocked: true, inRange: false });
    expect(dayState('2026-12-04', range, opts)).toMatchObject({ disabled: false, inRange: true, isStart: false, isEnd: false });
    expect(dayState('2026-12-03', range, opts)).toMatchObject({ isStart: true });
    expect(dayState('2026-12-05', range, opts)).toMatchObject({ isEnd: true });
  });

  it('keeps the Pet Sitter holidays apart from mission days', () => {
    const missions = new Set(['2026-12-20']);
    expect(toggleHoliday([], '2026-12-24', missions)).toEqual(['2026-12-24']);
    expect(toggleHoliday(['2026-12-24'], '2026-12-24', missions)).toEqual([]);
    expect(toggleHoliday([], '2026-12-20', missions)).toEqual([]);
    expect(addHolidayRange(['2026-12-30'], { start: '2026-12-18', end: '2026-12-21' }, missions)).toEqual(['2026-12-18', '2026-12-19', '2026-12-21', '2026-12-30']);
    expect(daysOf('2026-12-30', addDays('2026-12-30', 3))).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });
});
