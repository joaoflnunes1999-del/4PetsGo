import { datesParam, linkDates, nearParam, nearValue, placeName, placeParam, roundNear, searchQuery } from '@/features/sitters/placeLink';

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

  it('adds the dates of the stay to the link', () => {
    expect(searchQuery({ service: 'boarding', cp: '74580', start: '2027-01-09', end: '2027-01-16' })).toBe('service=boarding&cp=74580&start=2027-01-09&end=2027-01-16');
    expect(searchQuery({ cp: '74580', start: '2027-01-16', end: '2027-01-09' })).toBe('cp=74580');
    expect(searchQuery({ cp: '74580', start: '2027-01-09' })).toBe('cp=74580');
  });

  it('reads the dates of a link within the calendar limits', () => {
    const today = '2026-12-30';
    expect(datesParam('2027-01-09', '2027-01-16', today)).toEqual({ startDate: '2027-01-09', days: 8 });
    expect(datesParam(['2026-12-30'], ['2026-12-30'], today)).toEqual({ startDate: '2026-12-30', days: 1 });
    expect(datesParam('2026-12-29', '2027-01-02', today)).toBeUndefined();
    expect(datesParam('2027-01-16', '2027-01-09', today)).toBeUndefined();
    expect(datesParam('2027-01-01', '2027-01-31', today)).toBeUndefined();
    expect(datesParam('2027-01-01', '2027-01-30', today)).toEqual({ startDate: '2027-01-01', days: 30 });
    expect(datesParam('2028-01-01', '2028-01-02', today)).toBeUndefined();
    expect(datesParam('2027-02-30', '2027-03-02', today)).toBeUndefined();
    expect(datesParam(undefined, '2027-01-02', today)).toBeUndefined();
  });

  it('turns a first day and a number of days back into the link dates', () => {
    expect(linkDates({ startDate: '2027-01-09', days: 8 })).toEqual({ start: '2027-01-09', end: '2027-01-16' });
    expect(linkDates({ startDate: '2027-02-28', days: 2 })).toEqual({ start: '2027-02-28', end: '2027-03-01' });
    expect(linkDates(undefined)).toEqual({});
  });
});
