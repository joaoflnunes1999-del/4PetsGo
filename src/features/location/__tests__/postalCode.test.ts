import { distanceKm } from '@/features/sitters/geo';

import { parsePostalCode } from '../postalCode';

const near = (code: string, lat: number, lng: number, km: number) => {
  const r = parsePostalCode(code);
  if (!r.ok) throw new Error(r.error);
  expect(distanceKm(r.approx, { lat, lng })).toBeLessThan(km);
  return r;
};

describe('postal codes', () => {
  it('reads French codes (5 digits) by department', () => {
    expect(near('75011', 48.86, 2.38, 10).country).toBe('FR');
    near('69003', 45.76, 4.85, 10);
    near('13008', 43.25, 5.38, 15);
    near('20000', 41.92, 8.74, 5); // Ajaccio (Corsica)
  });
  it('reads Swiss codes (4 digits) and Liechtenstein', () => {
    expect(near('1204', 46.2, 6.15, 5).country).toBe('CH');
    near('1003', 46.52, 6.63, 5);
    near('8001', 47.37, 8.54, 5);
    expect(near('9490', 47.14, 9.52, 3).country).toBe('CH');
  });
  it('accepts spaces and rejects bad or unserved codes', () => {
    expect(parsePostalCode(' 75 011 ').ok).toBe(true);
    expect(parsePostalCode('123').ok).toBe(false);
    expect(parsePostalCode('97400').ok).toBe(false);
    expect(parsePostalCode('ABCDE').ok).toBe(false);
  });
});
