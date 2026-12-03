import { demoSitterStats, formatDuration, funnel, monthlyEarnings, rate, statsFromJson, statTips, trend, type SitterStats } from '../sitterStats';

const base: SitterStats = statsFromJson({ days: 30 });
const good = { photoUri: 'x.jpg', bio: 'b'.repeat(200), servicesCount: 3 };

describe('sitter stats', () => {
  it('reads the server JSON with safe defaults', () => {
    expect(base.impressions).toBe(0);
    expect(base.medianAnswerMinutes).toBeNull();
    expect(base.ratings.count).toBe(0);
    expect(statsFromJson({ days: 12 }).days).toBe(30);
    expect(base.pro).toBe(false);
    expect(statsFromJson({ days: 7, pro: true, areaRequests: 5 })).toMatchObject({ pro: true, areaRequests: 5 });
  });

  it('computes rates, trends and the funnel', () => {
    expect(rate(1, 0)).toBeUndefined();
    expect(rate(1, 3)).toBe(33);
    expect(trend(12, 10)).toBe(20);
    expect(trend(5, 0)).toBeUndefined();
    const f = funnel({ ...base, impressions: 200, profileViews: 40, requests: 4, agreed: 2, completed: 1 });
    expect(f.map((s) => s.rate)).toEqual([undefined, 20, 10, 50, 50]);
  });

  it('formats answer times', () => {
    expect(formatDuration(0.2)).toBe('1 min');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(180)).toBe('3 h');
    expect(formatDuration(3 * 1440)).toBe('3 j');
  });

  it('gives the useful tips first, at most four', () => {
    expect(statTips({ ...base, impressions: 50, profileViews: 4 }, good).map((t) => t.id)).toEqual(['views']);
    expect(statTips(base, { servicesCount: 1 }).map((t) => t.id)).toEqual(['photo', 'bio', 'unseen', 'services']);
    const slow = statTips({ ...base, impressions: 10, requests: 5, answered: 2, medianAnswerMinutes: 300 }, good).map((t) => t.id);
    expect(slow).toEqual(['answer', 'speed']);
  });

  it('compares the price with the area only when the area is known', () => {
    const s = { ...base, impressions: 10, prices: [{ service: 'boarding' as const, currency: 'EUR', mineCents: 3000, areaCents: 2400 }] };
    expect(statTips(s, good)[0].title).toBe('Votre prix est 25 % au-dessus de votre zone');
    expect(statTips({ ...s, prices: [{ ...s.prices[0], areaCents: null }] }, good)).toEqual([]);
  });

  it('points at the weakest rating once there are enough reviews', () => {
    const s = { ...base, impressions: 10, ratings: { count: 3, care: 4.9, communication: 4.2, punctuality: 4.7, overall: 4.6 } };
    expect(statTips(s, good)[0].title).toBe('Point à travailler : la communication');
    expect(statTips({ ...s, ratings: { ...s.ratings, count: 2 } }, good)).toEqual([]);
  });

  it('lists six months of earnings in the main currency', () => {
    const now = new Date('2026-12-15T10:00:00Z');
    const m = monthlyEarnings({ ...base, earnings: [{ month: '2026-12', currency: 'EUR', cents: 500 }, { month: '2026-09', currency: 'EUR', cents: 300 }, { month: '2026-10', currency: 'CHF', cents: 100 }] }, now);
    expect(m.map((x) => x.month)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    expect(m.map((x) => x.cents)).toEqual([0, 0, 300, 0, 0, 500]);
  });

  it('has stable demo numbers', () => {
    expect(demoSitterStats(30).impressions).toBe(214);
    expect(demoSitterStats(7).requests).toBeGreaterThan(0);
  });
});
