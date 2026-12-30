import { nearParam, nearValue, placeName, placeParam, roundNear, searchQuery } from '@/features/sitters/placeLink';

describe('placeLink', () => {
  it('rounds a position to about 1 km', () => {
    expect(roundNear({ lat: 48.856614, lng: 2.3123 })).toEqual({ lat: 48.86, lng: 2.31 });
    expect(nearValue({ lat: 46.2, lng: 6.0 })).toBe('46.20,6.00');
  });

  it('reads near, rounded again, and refuses what is not a position', () => {
    expect(nearParam('48.85661,2.31234')).toEqual({ lat: 48.86, lng: 2.31 });
    expect(nearParam(['46.15,6.04'])).toEqual({ lat: 46.15, lng: 6.04 });
    expect(nearParam('91,2')).toBeUndefined();
    expect(nearParam('48,200')).toBeUndefined();
    expect(nearParam('Paris')).toBeUndefined();
    expect(nearParam(undefined)).toBeUndefined();
  });

  it('keeps the place as short plain text', () => {
    expect(placeParam('<b>75007</b>   Paris\u200b')).toBe('75007 Paris');
    expect(placeParam('x'.repeat(80))).toHaveLength(60);
    expect(placeParam(42)).toBe('');
  });

  it('names a chosen address without its street', () => {
    expect(placeName({ postalCode: '75007', city: 'Paris' })).toBe('75007 Paris');
    expect(placeName({ city: 'Genève' })).toBe('Genève');
  });

  it('builds the link with the place, or the postal code alone', () => {
    expect(searchQuery({ service: 'boarding', near: { lat: 48.85661, lng: 2.31234 }, place: '75007 Paris' })).toBe('service=boarding&near=48.86,2.31&place=75007%20Paris');
    expect(searchQuery({ service: 'dogWalking', cp: '74580' })).toBe('service=dogWalking&cp=74580');
    expect(searchQuery({})).toBe('');
  });
});
