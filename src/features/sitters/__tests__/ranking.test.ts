import type { SitterProfile } from '@/domain/types';

import { NEW_SITTER_BOOST_MISSIONS, datesCovered, firstStartWith, isAvailableOn, rankSitters } from '../ranking';

const PARIS = { lat: 48.8566, lng: 2.3522 };
// ~1 km of latitude ≈ 0.009°
const north = (km: number) => ({ lat: PARIS.lat + km * 0.009, lng: PARIS.lng });

function sitter(id: string, over: Partial<SitterProfile>): SitterProfile {
  return {
    id,
    firstName: id,
    handle: id,
    age: 30,
    avatarSeed: 1,
    cityId: 'paris',
    location: PARIS,
    radiusKm: 15,
    bio: '',
    experienceYears: 3,
    acceptedSpecies: ['dog', 'cat'],
    acceptedSizes: ['cat', 'dogSmall', 'dogMedium', 'dogLarge', 'dogXL'],
    services: [{ type: 'boarding', dailyRates: {} }, { type: 'homeVisits', dailyRates: {} }],
    certifications: [],
    pawPoints: 500,
    completedMissions: 10,
    rating: 4.8,
    reviewCount: 10,
    unavailableDates: [],
    joinedAt: '2025-01-01',
    ...over,
  };
}

const base = {
  service: 'boarding' as const,
  species: ['dog' as const],
  sizes: ['dogMedium' as const],
  dates: ['2026-12-01', '2026-12-02'],
  origin: PARIS,
};

describe('rankSitters', () => {
  it('filters out sitters without the service, with incompatible pets or unavailable', () => {
    const res = rankSitters(
      [
        sitter('ok', {}),
        sitter('noService', { services: [{ type: 'dogWalking', walkPrice: 1000 }] }),
        sitter('catsOnly', { acceptedSpecies: ['cat'] }),
        sitter('busy', { unavailableDates: ['2026-12-02'] }),
        sitter('far', { location: north(80) }),
      ],
      base,
    );
    expect(res.map((r) => r.sitter.id)).toEqual(['ok']);
  });

  it('ranks closer sitters first when profiles are similar', () => {
    const res = rankSitters([sitter('far', { location: north(12) }), sitter('near', { location: north(1) })], base);
    expect(res.map((r) => r.sitter.id)).toEqual(['near', 'far']);
  });

  it('New Sitter Boost helps a new profile but never beats a much closer one', () => {
    const newcomer = sitter('new', { location: north(4), completedMissions: 0, reviewCount: 0, rating: undefined, pawPoints: 0 });
    const veteranSame = sitter('vet', { location: north(4.5), pawPoints: 500 });
    const veteranClose = sitter('close', { location: north(0.5) });
    const ranked = rankSitters([veteranSame, newcomer], base);
    expect(ranked[0].sitter.id).toBe('new');
    expect(ranked[0].boosted).toBe(true);
    const far = rankSitters([veteranClose, { ...newcomer, location: north(14) }], base);
    expect(far[0].sitter.id).toBe('close');
  });

  it('stops the boost once the sitter has enough missions', () => {
    const res = rankSitters([sitter('anon', { completedMissions: NEW_SITTER_BOOST_MISSIONS })], base);
    expect(res[0].boosted).toBe(false);
  });
});

describe('isAvailableOn', () => {
  it('rejects a range that touches a blocked day', () => {
    const s = { unavailableDates: ['2026-12-24'] };
    expect(isAvailableOn(s, datesCovered('2026-12-20', 4))).toBe(true);
    expect(isAvailableOn(s, datesCovered('2026-12-20', 5))).toBe(false);
  });
});

describe('datesCovered', () => {
  it('lists consecutive ISO days across month boundaries', () => {
    expect(datesCovered('2026-11-30', 3)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02']);
  });
});

describe('firstStartWith', () => {
  const holidays = ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16'];
  const free = (start: string) => datesCovered(start, 3).every((d) => !holidays.includes(d));
  it('finds the first stay after the holidays', () => {
    expect(firstStartWith('2026-12-10', '2026-12-09', 120, free)).toBe('2026-12-17');
  });
  it('looks after the chosen day, never before tomorrow', () => {
    expect(firstStartWith('2026-12-20', '2026-12-09', 120, (s) => s === '2026-12-10' || s === '2026-12-25')).toBe('2026-12-25');
    expect(firstStartWith('2026-12-08', '2026-12-09', 5, (s) => s >= '2026-12-09')).toBe('2026-12-10');
  });
  it('gives up after the horizon', () => {
    expect(firstStartWith('2026-12-10', '2026-12-09', 3, () => false)).toBeUndefined();
  });
});
