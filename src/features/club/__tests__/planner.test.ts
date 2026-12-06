import type { SitterProfile } from '@/domain/types';

import { bestPeriods, blockedBySitter, freeCounts, freeLevel, matchSitters, plannerSitters } from '../planner';

const HOME = { lat: 45.9, lng: 6.12 };
const north = (km: number) => ({ lat: HOME.lat + km * 0.009, lng: HOME.lng });
const TODAY = '2027-02-01';
const NOW = Date.parse('2027-02-01T10:00:00Z');

function sitter(id: string, over: Partial<SitterProfile> = {}): SitterProfile {
  return {
    id,
    firstName: id,
    handle: id,
    age: 30,
    avatarSeed: 1,
    cityId: 'annecy',
    location: HOME,
    radiusKm: 10,
    bio: '',
    experienceYears: 3,
    acceptedSpecies: ['dog', 'cat'],
    acceptedSizes: ['cat', 'dogSmall', 'dogMedium', 'dogLarge', 'dogXL'],
    services: [{ type: 'boarding', dailyRates: {} }],
    certifications: [],
    pawPoints: 0,
    completedMissions: 0,
    rating: null,
    reviewCount: 0,
    identityVerified: false,
    unavailableDates: [],
    joinedAt: '2026-01-01',
    ...over,
  } as SitterProfile;
}

const criteria = { service: 'boarding' as const, species: ['dog' as const], sizes: ['dogMedium' as const], origin: HOME, favorites: [] as string[] };

describe('plannerSitters', () => {
  it('keeps those who fit the service and pets, favourites first then nearest, within reach', () => {
    const list = [
      sitter('far', { location: north(50) }),
      sitter('near', { location: north(2) }),
      sitter('nearest', { location: north(1) }),
      sitter('fav', { location: north(20) }),
      sitter('cats', { acceptedSpecies: ['cat'] }),
      sitter('walks', { services: [{ type: 'dogWalking', dailyRates: {} }] }),
    ];
    expect(plannerSitters(list, { ...criteria, favorites: ['fav'] }).map((s) => s.id)).toEqual(['fav', 'nearest', 'near']);
  });

  it('stops at the limit', () => {
    const list = Array.from({ length: 30 }, (_, i) => sitter(`s${i}`, { location: north(i / 10) }));
    expect(plannerSitters(list, criteria, 20)).toHaveLength(20);
  });
});

describe('free days, match and best periods', () => {
  const sitters = [
    sitter('a', { unavailableDates: ['2027-02-10', '2027-02-11'] }),
    sitter('b', { bookedDates: ['2027-02-05'] }),
    sitter('c', { unavailableDates: ['2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05', '2027-02-06'] }),
  ];
  const blocked = blockedBySitter(sitters, { service: 'boarding' }, TODAY, NOW);

  it('counts the free sitters per day, none in the past', () => {
    const c = freeCounts(blocked, '2027-01-31', 12, TODAY);
    expect(c['2027-01-31']).toBe(0);
    expect(c['2027-02-01']).toBe(3);
    expect(c['2027-02-05']).toBe(1);
    expect(c['2027-02-10']).toBe(2);
  });

  it('matches only the sitters free on every day of the period', () => {
    expect(matchSitters(blocked, ['2027-02-04', '2027-02-05'], TODAY)).toEqual(['a']);
    expect(matchSitters(blocked, ['2027-02-07', '2027-02-08'], TODAY)).toEqual(['a', 'b', 'c']);
    expect(matchSitters(blocked, ['2027-01-20'], TODAY)).toEqual([]);
  });

  it('suggests the best periods, never overlapping, earliest first on a tie', () => {
    const best = bestPeriods(blocked, 3, TODAY, 2, 20);
    expect(best[0]).toEqual({ start: '2027-02-07', end: '2027-02-09', free: 3 });
    expect(best[1].free).toBe(3);
    expect(best[1].start > best[0].end).toBe(true);
  });

  it('respects the Agenda Pro rules of a Pro sitter (weekly day off)', () => {
    const pro = sitter('pro', { proUntil: '2027-12-31T00:00:00Z', agendaRules: { maxVisitsPerDay: 1, maxWalksPerDay: 1, weeklyOffDays: [7], boardingGapDays: 0, minNoticeDays: 0 } });
    const b = blockedBySitter([pro], { service: 'boarding' }, TODAY, NOW);
    expect(freeCounts(b, '2027-02-06', 2, TODAY)).toEqual({ '2027-02-06': 1, '2027-02-07': 0 });
  });
});

describe('freeLevel', () => {
  it('colours by the share of sitters free', () => {
    expect(freeLevel(1, 8)).toBe(0);
    expect(freeLevel(2, 8)).toBe(1);
    expect(freeLevel(4, 8)).toBe(2);
    expect(freeLevel(6, 8)).toBe(3);
    expect(freeLevel(0, 0)).toBe(0);
  });
});
