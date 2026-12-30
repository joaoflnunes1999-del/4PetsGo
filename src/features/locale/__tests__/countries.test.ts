import { CURRENCY_BY_COUNTRY, KM_RATE, MIN_DAILY_PRICE, OWNER_CLUB_YEARLY_PRICE } from '@/features/pricing/config';
import { CITIES } from '@/features/sitters/cities';

import { COUNTRIES, COUNTRY_CODES, servedCountry } from '../countries';

const SIZES = ['cat', 'dogSmall', 'dogMedium', 'dogLarge', 'dogXL'] as const;
const round10 = (cents: number) => Math.round(cents / 10) * 10;

describe('served countries (the EU and Switzerland, 30/12/2026)', () => {
  it('covers the EU and Switzerland, not Iceland, Norway or the United Kingdom', () => {
    expect(COUNTRY_CODES).toHaveLength(28);
    for (const c of ['IS', 'NO', 'GB']) expect(COUNTRY_CODES).not.toContain(c);
    expect(servedCountry('IS')).toBeUndefined();
    expect(COUNTRY_CODES[0]).toBe('FR');
    for (const c of ['DE', 'ES', 'IT', 'PT', 'PL', 'SE', 'BG', 'CH']) expect(COUNTRY_CODES).toContain(c);
  });

  it('pays in euros everywhere but Switzerland', () => {
    for (const c of COUNTRY_CODES) expect(CURRENCY_BY_COUNTRY[c]).toBe(c === 'CH' ? 'CHF' : 'EUR');
  });

  it('scales France’s minimum prices by the minimum wage (rule of three), Switzerland unchanged', () => {
    const fr = COUNTRIES.FR;
    for (const c of COUNTRY_CODES) {
      const info = COUNTRIES[c];
      for (const s of SIZES) {
        if (c !== 'CH') expect(info.minDaily[s]).toBe(round10((fr.minDaily[s] * info.minWageEur!) / fr.minWageEur!));
        expect(MIN_DAILY_PRICE[c][s]).toBe(info.minDaily[s]);
      }
      // A bigger animal never has a lower minimum.
      SIZES.slice(1).forEach((s, i) => expect(info.minDaily[s]).toBeGreaterThanOrEqual(info.minDaily[SIZES[i]]));
    }
    expect(MIN_DAILY_PRICE.CH).toEqual({ cat: 2020, dogSmall: 2140, dogMedium: 2610, dogLarge: 3080, dogXL: 4030 });
    expect(MIN_DAILY_PRICE.DE.dogMedium).toBe(1410);
    expect(MIN_DAILY_PRICE.PT.cat).toBe(500);
  });

  it('keeps the km rate and the subscriptions the same in every country', () => {
    for (const c of COUNTRY_CODES) {
      expect(KM_RATE[c]).toBe(c === 'CH' ? 45 : 37);
      expect(OWNER_CLUB_YEARLY_PRICE[c]).toBe(4990);
    }
  });

  it('has at least one served city in every country', () => {
    for (const c of COUNTRY_CODES) expect(CITIES.some((city) => city.country === c)).toBe(true);
    expect(new Set(CITIES.map((c) => c.id)).size).toBe(CITIES.length);
  });

  it('maps ISO codes to a served country', () => {
    expect(servedCountry('li')).toBe('CH');
    expect(servedCountry('MC')).toBe('FR');
    expect(servedCountry('uk')).toBeUndefined();
    expect(servedCountry('es')).toBe('ES');
    expect(servedCountry('US')).toBeUndefined();
    expect(servedCountry(undefined)).toBeUndefined();
  });
});
