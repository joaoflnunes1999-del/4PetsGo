import { distanceKm } from '@/features/sitters/geo';

import { fromPhoton, mergeSuggestions, reverseFromPhoton, reverseUrls, searchUrls } from '../addressSearch';
import { parsePostalCode, postalExample, postalHasLetters } from '../postalCode';
import { postalTownFallbackUrl, postalTownUrl, townFromPhoton } from '../postalTown';
import berlin from './fixtures/photon-berlin.json';
import bruxelles from './fixtures/photon-bruxelles.json';
import porto from './fixtures/photon-porto.json';
import pc1000 from './fixtures/photon-postcode-1000.json';
import pc00950 from './fixtures/photon-postcode-00-950.json';
import pc1012ab from './fixtures/photon-postcode-1012ab.json';
import pcLv1050 from './fixtures/photon-postcode-lv-1050.json';
import revLisboa from './fixtures/photon-reverse-lisboa.json';

// Real Photon (OpenStreetMap) answers of 04/12/2026.
describe('addresses in the other served countries (Photon)', () => {
  it('searches Photon next to the official directories, leaning towards the member’s country', () => {
    const urls = searchUrls('Rua de Santa Catarina', 'PT')!;
    expect(urls.eu).toContain('https://photon.komoot.io/api/?q=Rua%20de%20Santa%20Catarina');
    expect(urls.eu).toContain('&lat=38.7223&lon=-9.1393'); // Lisboa
    expect(searchUrls('Rue de la Paix', 'FR')!.eu).not.toContain('&lat=');
    expect(reverseUrls({ lat: 38.72, lng: -9.14 }).eu).toBe('https://photon.komoot.io/reverse?lat=38.72&lon=-9.14&limit=1');
  });

  it('turns Photon answers into suggestions with their country', () => {
    const b = fromPhoton(berlin);
    expect(b[0]).toMatchObject({ street: 'Unter den Linden', postalCode: '10117', city: 'Berlin', country: 'DE' });
    expect(b.every((s) => s.country === 'DE')).toBe(true);
    const p = fromPhoton(porto);
    expect(p[0]).toMatchObject({ street: 'Rua de Santa Catarina', city: 'Porto', country: 'PT' });
    expect(p[0].label).toMatch(/^Rua de Santa Catarina, 4000-\d{3} Porto$/);
    expect(fromPhoton(bruxelles)[0].country).toBe('BE');
  });

  it('leaves out France, Switzerland (official directories) and the countries not served', () => {
    const json = {
      features: [
        { geometry: { coordinates: [2.35, 48.85] }, properties: { type: 'street', name: 'Rue X', postcode: '75001', city: 'Paris', countrycode: 'FR' } },
        { geometry: { coordinates: [6.14, 46.2] }, properties: { type: 'street', name: 'Rue Y', postcode: '1204', city: 'Genève', countrycode: 'CH' } },
        { geometry: { coordinates: [-21.9, 64.1] }, properties: { type: 'street', name: 'Laugavegur', postcode: '101', city: 'Reykjavík', countrycode: 'IS' } },
        { geometry: { coordinates: [7.42, 43.73] }, properties: { type: 'street', name: 'Boulevard Albert Ier', postcode: '98000', city: 'Monaco', countrycode: 'MC' } },
      ],
    };
    expect(fromPhoton(json).map((s) => s.country)).toEqual(['FR']); // Monaco, served as France
  });

  it('puts the member’s country first and drops weak matches last', () => {
    const list = mergeSuggestions('Unter den Linden 10', [], [], 'DE', fromPhoton(berlin));
    expect(list[0].country).toBe('DE');
    expect(list.length).toBeLessThanOrEqual(6);
    expect(new Set(list.map((s) => s.label)).size).toBe(list.length);
  });

  it('finds the address of a position', () => {
    const hit = reverseFromPhoton(revLisboa, { lat: 38.7223, lng: -9.1393 })!;
    expect(hit).toMatchObject({ country: 'PT', street: 'Campo dos Mártires da Pátria', postalCode: '1150-229', city: 'Lisboa' });
    expect(hit.distanceM).toBeLessThan(100);
  });
});

describe('postal codes in the chosen country', () => {
  it.each([
    ['10115', 'DE', '10115'],
    ['1040', 'BE', '1040'],
    ['1012ab', 'NL', '1012 AB'],
    ['l-1009', 'LU', 'L-1009'],
    ['1000001', 'PT', '1000-001'],
    ['1000', 'PT', '1000'],
    ['00950', 'PL', '00-950'],
    ['10557', 'GR', '105 57'],
    ['sw1a1aa', 'GB', 'SW1A 1AA'],
    ['d02 x285', 'IE', 'D02 X285'],
    ['1050', 'LV', 'LV-1050'],
    ['LT-01100', 'LT', 'LT-01100'],
    ['vlt1117', 'MT', 'VLT 1117'],
    ['11122', 'SE', '111 22'],
    ['28013', 'ES', '28013'],
  ] as const)('%s in %s → %s', (typed, country, code) => {
    const r = parsePostalCode(typed, country);
    if (!r.ok) throw new Error(r.error);
    expect(r).toMatchObject({ code, country });
  });

  it('rejects a code of the wrong format, with an example', () => {
    expect(parsePostalCode('1234', 'DE')).toEqual({ ok: false, error: 'Code postal invalide. Exemple : 12345' });
    expect(parsePostalCode('ABCD', 'ES').ok).toBe(false);
    expect(parsePostalCode('1234', 'NL').ok).toBe(false);
  });

  it('positions a code in its country (main city) until its town is found', () => {
    const r = parsePostalCode('28013', 'ES');
    if (!r.ok) throw new Error(r.error);
    expect(distanceKm(r.approx, { lat: 40.4168, lng: -3.7038 })).toBeLessThan(1);
  });

  it('keeps France and Switzerland told apart by the code, and their own checks', () => {
    expect(parsePostalCode('1204')).toMatchObject({ ok: true, country: 'CH' });
    expect(parsePostalCode('75011', 'FR')).toMatchObject({ ok: true, country: 'FR' });
    expect(parsePostalCode('1204', 'FR').ok).toBe(false);
    expect(parsePostalCode('97400', 'FR').ok).toBe(false);
  });

  it('gives an example and the keyboard of each country', () => {
    expect(postalExample('NL')).toBe('1012 AB');
    expect(postalHasLetters('NL')).toBe(true);
    expect(postalHasLetters('GB')).toBe(true);
    expect(postalHasLetters('DE')).toBe(false);
    expect(postalExample('FR')).toBe('75011');
  });
});

describe('town of a postal code in the other countries (Photon)', () => {
  it('reads the town of the code in that country only', () => {
    expect(postalTownUrl('00-950', 'PL')).toBe('https://photon.komoot.io/api/?q=00-950&osm_tag=place:postcode&limit=15');
    expect(townFromPhoton(pc00950, '00-950', 'PL')?.town).toBe('Warszawa');
    expect(townFromPhoton(pc1012ab, '1012 AB', 'NL')?.town).toBe('Amsterdam');
    expect(townFromPhoton(pcLv1050, 'LV-1050', 'LV')?.town).toBe('Rīga');
    // « 1000 » is Brussels in Belgium and Ljubljana in Slovenia.
    expect(townFromPhoton(pc1000, '1000', 'BE')?.town).toBe('Bruxelles - Brussel');
    expect(townFromPhoton(pc1000, '1000', 'SI')?.town).toBe('Ljubljana');
    expect(townFromPhoton(pc1000, '1000', 'DK')).toBeUndefined();
    expect(townFromPhoton(null, '1000', 'BE')).toBeUndefined();
  });

  it('looks a Portuguese code missing from the map up by its first 4 digits', () => {
    expect(postalTownFallbackUrl('1000-001', 'PT')).toBe(postalTownUrl('1000', 'PT'));
    expect(postalTownFallbackUrl('1000', 'PT')).toBeUndefined();
    expect(postalTownFallbackUrl('28013', 'ES')).toBeUndefined();
  });
});
