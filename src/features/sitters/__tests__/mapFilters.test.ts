import { activeFilterCount, applyMapFilters, hasResidentPets } from '../mapFilters';
import { DEMO_SITTERS } from '../demoSitters';

const items = DEMO_SITTERS.map((sitter, i) => ({ sitter, distanceKm: i + 1 }));
const ctx = { service: 'boarding' as const, size: 'dogLarge' as const, favorites: ['sitter-ines'] };
const ids = (xs: typeof items) => xs.map((x) => x.sitter.id);

describe('map filters', () => {
  it('keeps everything without filters', () => {
    expect(applyMapFilters(items, {}, ctx)).toHaveLength(items.length);
    expect(activeFilterCount({})).toBe(0);
  });
  it('filters by distance, rating, verification and favourites', () => {
    expect(applyMapFilters(items, { maxKm: 3 }, ctx).every((x) => x.distanceKm <= 3)).toBe(true);
    expect(applyMapFilters(items, { minRating: 4.5 }, ctx).every((x) => (x.sitter.rating ?? 0) >= 4.5)).toBe(true);
    expect(applyMapFilters(items, { verifiedOnly: true }, ctx).every((x) => x.sitter.identityVerified)).toBe(true);
    expect(ids(applyMapFilters(items, { favoritesOnly: true }, ctx))).toEqual(['sitter-ines']);
  });
  it('applies garden and no-pets only to boarding', () => {
    const garden = applyMapFilters(items, { garden: true, noResidentPets: true }, ctx);
    expect(garden.every((x) => x.sitter.home && x.sitter.home.garden !== 'none' && !hasResidentPets(x.sitter))).toBe(true);
    expect(applyMapFilters(items, { garden: true }, { ...ctx, service: 'dogWalking' })).toHaveLength(items.length);
  });
  it('filters on the average price of recent stays', () => {
    const cheap = applyMapFilters(items, { maxAvgCents: 1 }, ctx);
    // only sitters without any history for this animal type remain
    expect(cheap.length).toBeLessThan(items.length);
    expect(activeFilterCount({ maxKm: 5, verifiedOnly: true, garden: false })).toBe(2);
  });
});
