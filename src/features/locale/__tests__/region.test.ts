import { countriesFor, countryFromRegion } from '../region';

describe('device region', () => {
  it('maps Swiss regions to CH and everything else to FR', () => {
    expect(countryFromRegion('CH')).toBe('CH');
    expect(countryFromRegion('ch')).toBe('CH');
    expect(countryFromRegion('LI')).toBe('CH');
    expect(countryFromRegion('FR')).toBe('FR');
    expect(countryFromRegion('PT')).toBe('FR');
    expect(countryFromRegion(undefined)).toBe('FR');
    expect(countryFromRegion(null)).toBe('FR');
  });
  it('lists the device country first', () => {
    expect(countriesFor('CH')).toEqual(['CH', 'FR']);
    expect(countriesFor('FR')).toEqual(['FR', 'CH']);
    expect(countriesFor('BE')).toEqual(['FR', 'CH']);
  });
});
