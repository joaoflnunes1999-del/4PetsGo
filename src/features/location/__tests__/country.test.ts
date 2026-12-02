import { addressFromApple, addressFromNominatim, addressLabel, countryAt, countryFromIso } from '../country';

describe('countryAt (offline border)', () => {
  it.each([
    ['Viry', 46.115, 6.038, 'FR'],
    ['Saint-Julien-en-Genevois', 46.144, 6.082, 'FR'],
    ['Annemasse', 46.193, 6.234, 'FR'],
    ['Saint-Louis', 47.59, 7.56, 'FR'],
    ['Paris', 48.857, 2.352, 'FR'],
    ['Genève', 46.204, 6.143, 'CH'],
    ['Carouge', 46.181, 6.139, 'CH'],
    ['Bâle', 47.559, 7.588, 'CH'],
    ['Lugano', 46.004, 8.951, 'CH'],
    ['Vaduz (Liechtenstein, francs)', 47.141, 9.521, 'CH'],
  ])('%s', (_name, lat, lng, country) => expect(countryAt({ lat, lng })).toBe(country));
});

describe('reverse geocoding', () => {
  it('maps ISO codes', () => {
    expect(countryFromIso('FR')).toBe('FR');
    expect(countryFromIso('li')).toBe('CH');
    expect(countryFromIso('de')).toBeUndefined();
  });
  it('reads Nominatim', () => {
    const a = addressFromNominatim({ address: { house_number: '12', road: 'Rue Villa Mary', village: 'Viry', postcode: '74580', country_code: 'fr' } });
    expect(a).toEqual({ country: 'FR', street: '12 Rue Villa Mary', postalCode: '74580', city: 'Viry' });
    expect(addressLabel(a)).toBe('12 Rue Villa Mary, 74580 Viry');
    expect(addressFromNominatim(null)).toEqual({ country: undefined, street: undefined, postalCode: undefined, city: undefined });
  });
  it('reads Apple', () => {
    expect(addressFromApple({ isoCountryCode: 'CH', streetNumber: '3', street: 'Rue du Rhône', postalCode: '1204', city: 'Genève' })).toEqual({
      country: 'CH',
      street: '3 Rue du Rhône',
      postalCode: '1204',
      city: 'Genève',
    });
    expect(addressLabel({})).toBeUndefined();
  });
});
