import { LAUNCH_COUNTRIES, LAUNCH_ZONE, inLaunchZone, isOpenPlace, openCountries, servedCountry } from '../countries';
import { countriesFor, countryFromRegion } from '../region';

const launch = openCountries(true);

describe('launch area (all of France and Portugal, Swiss Geneva area)', () => {
  it('France, Portugal and Switzerland with the real project; every configured country in the demo and the tests', () => {
    expect(LAUNCH_COUNTRIES).toEqual(['FR', 'PT', 'CH']);
    expect(launch).toEqual(['FR', 'PT', 'CH']);
    expect(openCountries(false)).toHaveLength(30);
    expect(servedCountry('de')).toBe('DE');
  });

  it('50 km around Viry: Geneva, Gland, Annecy, Thonon in; Lausanne, Lyon, Paris out', () => {
    expect(LAUNCH_ZONE.radiusKm).toBe(50);
    const inside = (lat: number, lng: number) => inLaunchZone({ lat, lng }, true);
    expect(inside(46.2044, 6.1432)).toBe(true); // Genève
    expect(inside(46.4206, 6.2705)).toBe(true); // Gland
    expect(inside(45.8992, 6.1294)).toBe(true); // Annecy
    expect(inside(46.3705, 6.4797)).toBe(true); // Thonon-les-Bains
    expect(inside(46.5197, 6.6323)).toBe(false); // Lausanne
    expect(inside(45.764, 4.8357)).toBe(false); // Lyon
    expect(inside(48.8566, 2.3522)).toBe(false); // Paris
    // Without a project (demo, E2E), everywhere.
    expect(inLaunchZone({ lat: 48.8566, lng: 2.3522 }, false)).toBe(true);
  });

  it('France and Portugal everywhere, Switzerland only in the zone, other countries closed', () => {
    const open = (c: 'FR' | 'PT' | 'CH' | 'DE', lat: number, lng: number) => isOpenPlace(c, { lat, lng }, true);
    expect(LAUNCH_ZONE.countries).toEqual(['CH']);
    expect(open('FR', 48.8566, 2.3522)).toBe(true); // Paris
    expect(open('FR', 43.2965, 5.3698)).toBe(true); // Marseille
    expect(open('FR', 46.1462, 6.0806)).toBe(true); // Viry area
    expect(open('PT', 38.7223, -9.1393)).toBe(true); // Lisboa
    expect(open('PT', 37.0194, -7.9322)).toBe(true); // Faro
    expect(open('CH', 46.2044, 6.1432)).toBe(true); // Genève
    expect(open('CH', 46.4206, 6.2705)).toBe(true); // Gland
    expect(open('CH', 46.5197, 6.6323)).toBe(false); // Lausanne
    expect(open('CH', 47.3769, 8.5417)).toBe(false); // Zurich
    expect(open('DE', 52.52, 13.405)).toBe(false); // Berlin
    expect(isOpenPlace(undefined, { lat: 48.8566, lng: 2.3522 }, true)).toBe(false);
    // Demo: everywhere.
    expect(isOpenPlace('DE', { lat: 52.52, lng: 13.405 }, false)).toBe(true);
  });

  it('starts every device in an open country: Portugal, Switzerland and Liechtenstein as Switzerland, anywhere else France', () => {
    expect(countryFromRegion('FR', launch)).toBe('FR');
    expect(countryFromRegion('MC', launch)).toBe('FR');
    expect(countryFromRegion('CH', launch)).toBe('CH');
    expect(countryFromRegion('LI', launch)).toBe('CH');
    expect(countryFromRegion('PT', launch)).toBe('PT');
    expect(countryFromRegion('de', launch)).toBe('FR');
    expect(countryFromRegion(undefined, launch)).toBe('FR');
    expect(countriesFor('CH', launch)).toEqual(['CH', 'FR', 'PT']);
    expect(countriesFor('PT', launch)).toEqual(['PT', 'FR', 'CH']);
  });

  it('demo: the device country when configured, else France', () => {
    const all = openCountries(false);
    expect(countryFromRegion('de', all)).toBe('DE');
    expect(countryFromRegion('JP', all)).toBe('FR');
    expect(countriesFor('BE', all)[0]).toBe('BE');
  });
});
