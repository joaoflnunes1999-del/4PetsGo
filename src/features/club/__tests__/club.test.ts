import { busyDays, clubBreakEvenCents, clubSavingCents, clubSavingsTotal, isClubActive, nextClubWatch, unreadClubAlerts } from '../club';

const day = (n: number) => new Date(Date.UTC(2026, 11, 10 + n)).toISOString().slice(0, 10);
const base = { firstName: 'Inès', location: { lat: 48.85, lng: 2.35 }, unavailableDates: [] as string[] };

describe('Owner Club', () => {
  it('is active while club_until is in the future, or with the demo switch', () => {
    expect(isClubActive({ clubUntil: '2099-01-01T00:00:00Z' })).toBe(true);
    expect(isClubActive({ clubUntil: '2000-01-01T00:00:00Z', ownerClub: true })).toBe(false);
    expect(isClubActive({ ownerClub: true })).toBe(true);
    expect(isClubActive(undefined)).toBe(false);
  });

  it('saves 4 % of each mission (5 % fee → 1 %), rounded like the server', () => {
    expect(clubSavingCents(21000)).toBe(840);
    expect(clubSavingCents(3333)).toBe(167 - 33);
    expect(clubSavingsTotal([21000, 10000])).toBe(1240);
    expect(clubBreakEvenCents(4900)).toBe(122500);
  });

  it('takes a snapshot first, then alerts on freed favourite days and new Pro sitters near home', () => {
    const today = day(0);
    const fav = { ...base, id: 's1', handle: 'Ines41', unavailableDates: [day(3), day(4)] };
    const far = { ...base, id: 's2', handle: 'Far', location: { lat: 45.76, lng: 4.83 }, proUntil: '2099-01-01T00:00:00Z' };
    const input = { favorites: ['s1'], home: { lat: 48.86, lng: 2.34 }, today, now: '2026-12-10T10:00:00Z' };
    const first = nextClubWatch(undefined, { ...input, sitters: [fav, far] });
    expect(first.alerts).toEqual([]);
    expect(first.busy.s1).toEqual([day(3), day(4)]);

    const freed = { ...fav, unavailableDates: [day(4)] };
    const newPro = { ...base, id: 's3', handle: 'Zoe', proUntil: '2099-01-01T00:00:00Z' };
    const newFree = { ...base, id: 's4', handle: 'Free' };
    const next = nextClubWatch(first, { ...input, sitters: [freed, far, newPro, newFree], now: '2026-12-10T11:00:00Z' });
    expect(next.alerts.map((a) => a.id).sort()).toEqual([`freed:s1:${day(3)}`, 'new:s3']);
    expect(unreadClubAlerts(next)).toBe(2);
    // Never repeated.
    const again = nextClubWatch(next, { ...input, sitters: [freed, far, newPro, newFree], now: '2026-12-10T12:00:00Z' });
    expect(again.alerts).toHaveLength(2);
    expect(unreadClubAlerts({ ...again, seenAt: '2026-12-10T12:00:00Z' })).toBe(0);
  });

  it('counts holidays, booked days and stays as busy, from today on', () => {
    const s = { ...base, id: 'x', handle: 'x', unavailableDates: [day(-1), day(2)], bookedDates: [day(5)], dayLoads: { [day(6)]: { boarding: true, visits: 0, walks: 0 }, [day(7)]: { boarding: false, visits: 1, walks: 0 } } };
    expect(busyDays(s, day(0))).toEqual([day(2), day(5), day(6)]);
  });
});

describe('prioritizeClub', () => {
  it('puts the open requests of members first, keeping the order otherwise', () => {
    const { prioritizeClub } = jest.requireActual('../club') as typeof import('../club');
    const list = [
      { id: 'a', status: 'open' },
      { id: 'b', status: 'locked', ownerClub: true },
      { id: 'c', status: 'open', ownerClub: true },
      { id: 'd', status: 'open' },
    ];
    expect(prioritizeClub(list).map((r) => r.id)).toEqual(['c', 'a', 'b', 'd']);
  });
});
