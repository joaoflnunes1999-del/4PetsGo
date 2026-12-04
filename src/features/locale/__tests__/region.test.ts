import { countriesFor, countryFromRegion } from '../region';

describe('device region', () => {
  it('maps served countries to themselves, Liechtenstein to CH and the rest to FR', () => {
    expect(countryFromRegion('CH')).toBe('CH');
    expect(countryFromRegion('ch')).toBe('CH');
    expect(countryFromRegion('LI')).toBe('CH');
    expect(countryFromRegion('FR')).toBe('FR');
    expect(countryFromRegion('MC')).toBe('FR');
    expect(countryFromRegion('PT')).toBe('PT');
    expect(countryFromRegion('de')).toBe('DE');
    expect(countryFromRegion('GB')).toBe('GB');
    expect(countryFromRegion('JP')).toBe('FR');
    expect(countryFromRegion(undefined)).toBe('FR');
    expect(countryFromRegion(null)).toBe('FR');
  });

  it('lists the device country first', () => {
    expect(countriesFor('CH')).toEqual(['CH', 'FR']);
    expect(countriesFor('FR')).toEqual(['FR', 'CH']);
    expect(countriesFor('BE')).toEqual(['BE', 'FR', 'CH']);
    expect(countriesFor('US')).toEqual(['FR', 'CH']);
  });
});
