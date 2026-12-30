import { DEMO_SITTERS } from '@/features/sitters/demoSitters';
import { cardFromRow, demoCards, memberSearchHref, postalParam, serviceParam, type PublicSitterRow } from '@/features/sitters/publicSearch';

const row: PublicSitterRow = {
  id: 'a2dd',
  first_name: 'João',
  avatar_path: 'a2dd/avatar.jpg',
  town: 'Viry',
  city_id: 'annecy',
  country: 'FR',
  rating: '4.8',
  review_count: 3,
  pro: true,
  distance_km: 1,
  services: ['boarding', 'grooming', 'dogWalking'],
  review_comment: 'Parfait',
  review_rating: 5,
  review_at: '2026-12-01T10:00:00Z',
};

describe('visitors search', () => {
  it('reads the site form', () => {
    expect(serviceParam('homeVisits')).toBe('homeVisits');
    expect(serviceParam(['dogWalking'])).toBe('dogWalking');
    expect(serviceParam('grooming')).toBeUndefined();
    expect(postalParam(' 74580 ')).toBe('74580');
    expect(postalParam('<b>1204</b>')).toBe('b1204b');
    expect(postalParam(undefined)).toBe('');
  });

  it('turns a server row into a card (no level, no price)', () => {
    const c = cardFromRow(row, 'https://x/avatar.jpg');
    expect(c).toMatchObject({ firstName: 'João', rating: 4.8, reviewCount: 3, pro: true, distanceKm: 1, services: ['boarding', 'dogWalking'] });
    expect(c.review).toEqual({ comment: 'Parfait', rating: 5, at: '2026-12-01T10:00:00Z' });
    expect(Object.keys(c)).not.toContain('pawPoints');
    expect(cardFromRow({ ...row, rating: null, review_comment: null }).rating).toBeUndefined();
    expect(cardFromRow({ ...row, review_comment: null }).review).toBeUndefined();
  });

  it('demo cards follow the server rules: 30 km, service, nearest first', () => {
    const paris = { lat: 48.8566, lng: 2.3522 };
    const all = demoCards(DEMO_SITTERS, paris, undefined, new Date('2026-12-10'));
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((c) => c.distanceKm <= 30)).toBe(true);
    expect(all.map((c) => c.distanceKm)).toEqual([...all.map((c) => c.distanceKm)].sort((a, b) => a - b));
    const walks = demoCards(DEMO_SITTERS, paris, 'dogWalking', new Date('2026-12-10'));
    expect(walks.every((c) => c.services.includes('dogWalking'))).toBe(true);
    expect(demoCards(DEMO_SITTERS, { lat: 0, lng: 0 }, undefined, new Date())).toEqual([]);
  });

  it('sends a member to their own search with the same place', () => {
    expect(memberSearchHref({ cp: '74580', service: 'boarding' })).toBe('/search?service=boarding&cp=74580');
    expect(memberSearchHref({ near: { lat: 48.856, lng: 2.312 }, place: '75007 Paris', service: 'homeVisits' })).toBe('/search?service=homeVisits&near=48.86,2.31&place=75007%20Paris');
    expect(memberSearchHref({})).toBe('/search');
  });
});
