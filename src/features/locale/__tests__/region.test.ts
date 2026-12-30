import { COUNTRIES, COUNTRY_CODES, servedCountry } from '../countries';
import { countriesFor, countryFromRegion } from '../region';

describe('served countries: the European Union and Switzerland (30/12/2026)', () => {
  it('28 countries, France first; Liechtenstein and Monaco mapped', () => {
    expect(COUNTRY_CODES).toHaveLength(28);
    expect(COUNTRY_CODES[0]).toBe('FR');
    expect(servedCountry('de')).toBe('DE');
    expect(servedCountry('LI')).toBe('CH');
    expect(servedCountry('MC')).toBe('FR');
    expect(servedCountry('GB')).toBeUndefined();
    expect(servedCountry('NO')).toBeUndefined();
    expect(servedCountry('US')).toBeUndefined();
  });

  it('starts every device in its country when served, else France', () => {
    expect(countryFromRegion('de')).toBe('DE');
    expect(countryFromRegion('CH')).toBe('CH');
    expect(countryFromRegion('LI')).toBe('CH');
    expect(countryFromRegion('JP')).toBe('FR');
    expect(countryFromRegion(undefined)).toBe('FR');
    expect(countriesFor('BE')[0]).toBe('BE');
    expect(countriesFor('BE')).toHaveLength(28);
  });

  it('minimum prices follow the reference wage (rule of three from France, rounded to 10 cents)', () => {
    const fr = COUNTRIES.FR;
    for (const c of COUNTRY_CODES) {
      const info = COUNTRIES[c];
      if (!info.minWageEur) continue;
      for (const size of Object.keys(fr.minDaily) as (keyof typeof fr.minDaily)[]) {
        expect(info.minDaily[size]).toBe(Math.round((fr.minDaily[size] * info.minWageEur) / fr.minWageEur! / 10) * 10);
      }
    }
    expect(COUNTRIES.DK.minDaily.cat).toBe(1510);
    expect(COUNTRIES.IT.minDaily.dogXL).toBe(1370);
  });
});
