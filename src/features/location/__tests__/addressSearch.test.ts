import { fromGeoAdmin, fromGeopf, matchScore, mergeSuggestions, searchUrls } from '../addressSearch';

// Real answers of both directories (02/12/2026), trimmed.
const GEOPF = {
  type: 'FeatureCollection',
  features: [
    {
      geometry: { type: 'Point', coordinates: [2.294597, 48.858819] },
      properties: { label: '5 Avenue Anatole France 75007 Paris', score: 0.954, housenumber: '5', id: '75107_0306_00005', name: '5 Avenue Anatole France', postcode: '75007', city: 'Paris', type: 'housenumber', street: 'Avenue Anatole France' },
    },
    { geometry: { coordinates: [1.128447, 49.45091] }, properties: { label: 'Rue de Lausanne 76000 Rouen', score: 0.31, id: '76540_4700', name: 'Rue de Lausanne', postcode: '76000', city: 'Rouen' } },
    { geometry: { coordinates: [55.45, -20.88] }, properties: { label: 'Rue de Paris 97400 Saint-Denis', score: 0.9, name: 'Rue de Paris', postcode: '97400', city: 'Saint-Denis' } },
  ],
};
const GEOADMIN = {
  results: [
    { id: 714258, attrs: { label: 'Rue de Genève 12 <b>1003 Lausanne</b>', lat: 46.522178, lon: 6.628312, featureId: '883360_0' } },
    { attrs: { label: 'Landstrasse 100 <b>9490 Vaduz</b>', lat: 47.150707, lon: 9.511677, featureId: '299001302_1' } },
  ],
};

describe('address suggestions', () => {
  it('reads the French directory: exact address, position, France', () => {
    const [paris, ...rest] = fromGeopf(GEOPF);
    expect(paris).toMatchObject({ label: '5 Avenue Anatole France, 75007 Paris', street: '5 Avenue Anatole France', postalCode: '75007', city: 'Paris', country: 'FR' });
    expect(paris.point).toEqual({ lat: 48.858819, lng: 2.294597 });
    // weak match (Rouen) and overseas department left out
    expect(rest).toHaveLength(0);
  });

  it('reads the Swiss directory (Switzerland and Liechtenstein pay in francs)', () => {
    const [lausanne, vaduz] = fromGeoAdmin(GEOADMIN);
    expect(lausanne).toMatchObject({ label: 'Rue de Genève 12, 1003 Lausanne', street: 'Rue de Genève 12', postalCode: '1003', city: 'Lausanne', country: 'CH' });
    expect(vaduz).toMatchObject({ postalCode: '9490', city: 'Vaduz', country: 'CH' });
  });

  it('on a tie, orders by the postal code typed, else by the device country', () => {
    const fr = fromGeopf(GEOPF);
    const ch = fromGeoAdmin(GEOADMIN);
    expect(mergeSuggestions('5 avenue anatole france 75007', fr, ch, 'CH').map((s) => s.country)).toEqual(['FR']);
    expect(mergeSuggestions('rue de geneve 1003', fr, ch, 'FR')[0].country).toBe('CH');
    // equally good matches: the device's country first
    expect(mergeSuggestions('xyzw', fr, ch, 'FR')[0].country).toBe('FR');
    expect(mergeSuggestions('xyzw', fr, ch, 'CH')[0].country).toBe('CH');
  });

  it('puts the best match first, whatever the country (real case: Rue de Lausanne 11, Genève)', () => {
    const rouen = { id: 'fr:1', label: 'Rue de Lausanne, 76000 Rouen', street: 'Rue de Lausanne', postalCode: '76000', city: 'Rouen', country: 'FR' as const, point: { lat: 49.45, lng: 1.12 } };
    const geneve = { id: 'ch:1', label: 'Rue de Lausanne 11, 1201 Genève', street: 'Rue de Lausanne 11', postalCode: '1201', city: 'Genève', country: 'CH' as const, point: { lat: 46.21, lng: 6.14 } };
    expect(mergeSuggestions('Rue de Lausanne 11 Gen', [rouen], [geneve], 'FR')[0].city).toBe('Genève');
    expect(matchScore('5 Avenue Anatole France', '5 Avenue Anatole France, 75007 Paris')).toBe(1);
    expect(matchScore('5 Avenue Anatole France', 'Quai Anatole France, 75007 Paris')).toBeLessThan(1);
    expect(matchScore('chemin de beranges', 'Chemin de Béranges 128')).toBe(1); // accents ignored
  });

  it('waits for 4 characters', () => {
    expect(searchUrls('12 ')).toBeUndefined();
    expect(searchUrls('128 Chemin Vy')!.fr).toContain('q=128%20Chemin%20Vy');
  });

  it('survives an unexpected answer', () => {
    expect(fromGeopf(null)).toEqual([]);
    expect(fromGeoAdmin({ results: [{}] })).toEqual([]);
  });
});

describe('position → address (official directories, real answers of 03/12/2026)', () => {
  const { reverseFromGeopf, reverseFromGeoAdmin, nearestReverse, reverseUrls } = jest.requireActual('../addressSearch') as typeof import('../addressSearch');
  const GEOPF_STJULIEN = { features: [{ properties: { type: 'housenumber', name: '6 Place du général de gaulle', label: '6 Place du général de gaulle 74160 Saint-Julien-en-Genevois', street: 'Place du général de gaulle', postcode: '74160', city: 'Saint-Julien-en-Genevois', distance: 7 } }] };
  const GEOADMIN_GENEVE = {
    results: [
      { geometry: { type: 'Point', coordinates: [6.143604, 46.204178] }, properties: { stn_label: 'Rue de la Monnaie', adr_number: '1', zip_label: '1204 Genève', com_name: 'Genève' } },
      { geometry: { type: 'Point', coordinates: [6.1455, 46.2051] }, properties: { stn_label: 'Quai des Forces-Motrices', adr_number: '14', zip_label: '1204 Genève', com_name: 'Genève' } },
    ],
  };
  it('reads the French answer', () => {
    expect(reverseFromGeopf(GEOPF_STJULIEN)).toEqual({ country: 'FR', street: '6 Place du général de gaulle', postalCode: '74160', city: 'Saint-Julien-en-Genevois', distanceM: 7 });
    expect(reverseFromGeopf({ features: [] })).toBeUndefined(); // a point in Switzerland: nothing in France
  });
  it('reads the Swiss answer and keeps the nearest building', () => {
    const hit = reverseFromGeoAdmin(GEOADMIN_GENEVE, { lat: 46.2044, lng: 6.1432 });
    expect(hit).toMatchObject({ country: 'CH', street: 'Rue de la Monnaie 1', postalCode: '1204', city: 'Genève' });
    expect(hit!.distanceM).toBeLessThan(60);
  });
  it('near the border, the closest real address decides the country', () => {
    const fr = { country: 'FR' as const, distanceM: 7 };
    const ch = { country: 'CH' as const, distanceM: 900 };
    expect(nearestReverse(fr, ch)?.country).toBe('FR');
    expect(nearestReverse(undefined, ch)?.country).toBe('CH');
    expect(nearestReverse(undefined, undefined)).toBeUndefined();
  });
  it('builds both lookups around the point', () => {
    const u = reverseUrls({ lat: 46.2044, lng: 6.1432 });
    expect(u.fr).toContain('lon=6.1432&lat=46.2044');
    expect(u.ch).toContain('geometry=6.1432,46.2044');
  });
});
