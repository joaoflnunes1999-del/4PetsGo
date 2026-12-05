import { LAUNCH_COUNTRIES, openCountries, servedCountry } from '../countries';
import { countriesFor, countryFromRegion } from '../region';

const launch = openCountries(true);

describe('open countries (France first, 05/12/2026)', () => {
  it('only France with the real project; every configured country in the demo and the tests', () => {
    expect(LAUNCH_COUNTRIES).toEqual(['FR']);
    expect(launch).toEqual(['FR']);
    expect(openCountries(false)).toHaveLength(30);
    expect(servedCountry('de')).toBe('DE');
  });

  it('starts every device in an open country: France, Monaco as France, anywhere else France', () => {
    expect(countryFromRegion('FR', launch)).toBe('FR');
    expect(countryFromRegion('MC', launch)).toBe('FR');
    expect(countryFromRegion('CH', launch)).toBe('FR');
    expect(countryFromRegion('LI', launch)).toBe('FR');
    expect(countryFromRegion('de', launch)).toBe('FR');
    expect(countryFromRegion('JP', launch)).toBe('FR');
    expect(countryFromRegion(undefined, launch)).toBe('FR');
    expect(countryFromRegion(null, launch)).toBe('FR');
    expect(countriesFor('CH', launch)).toEqual(['FR']);
  });

  it('demo: the device country when configured (Liechtenstein as Switzerland), else France', () => {
    const all = openCountries(false);
    expect(countryFromRegion('CH', all)).toBe('CH');
    expect(countryFromRegion('LI', all)).toBe('CH');
    expect(countryFromRegion('de', all)).toBe('DE');
    expect(countryFromRegion('JP', all)).toBe('FR');
    expect(countriesFor('BE', all)[0]).toBe('BE');
  });
});
