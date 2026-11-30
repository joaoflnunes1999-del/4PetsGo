import type { SitterProfile, StayRecord } from '@/domain/types';

import { averageRecentPrice } from '../averagePrice';
import { DEMO_SITTERS } from '../demoSitters';

const stay = (unitPriceCents: number, endedAt: string, over: Partial<StayRecord> = {}): StayRecord => ({
  service: 'boarding',
  size: 'dogLarge',
  unitPriceCents,
  endedAt,
  ...over,
});
const withStays = (recentStays: StayRecord[]) => ({ ...DEMO_SITTERS[0], recentStays }) as SitterProfile;

describe('average price of recent stays', () => {
  it('averages the same service and animal type only, rounded to 10 cents', () => {
    const s = withStays([
      stay(2000, '2026-11-01'),
      stay(2500, '2026-11-10'),
      stay(9000, '2026-11-12', { size: 'cat' }),
      stay(9000, '2026-11-12', { service: 'homeVisits' }),
    ]);
    expect(averageRecentPrice(s, 'boarding', 'dogLarge')).toBe(2250);
  });
  it('keeps only the 10 most recent stays', () => {
    const old = Array.from({ length: 5 }, (_, i) => stay(10000, `2025-01-0${i + 1}`));
    const recent = Array.from({ length: 10 }, (_, i) => stay(2000, `2026-10-${String(i + 10)}`));
    expect(averageRecentPrice(withStays([...old, ...recent]), 'boarding', 'dogLarge')).toBe(2000);
  });
  it('is undefined without a stay for that animal type', () => {
    expect(averageRecentPrice(withStays([stay(2000, '2026-11-01')]), 'boarding', 'cat')).toBeUndefined();
    expect(averageRecentPrice(withStays([]), 'boarding', 'dogLarge')).toBeUndefined();
  });
  it('gives demo sitters a history for the sizes they accept', () => {
    const ines = DEMO_SITTERS.find((s) => s.id === 'sitter-ines')!;
    expect(averageRecentPrice(ines, 'boarding', 'dogLarge')).toBeGreaterThan(0);
  });
});
