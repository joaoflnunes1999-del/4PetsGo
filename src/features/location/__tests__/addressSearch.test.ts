import { fromGeoAdmin, fromGeopf, matchScore, mergeSuggestions, searchUrls } from '../addressSearch';

// Real answers of both directories (02/12/2026), trimmed.
const GEOPF = {
  type: 'FeatureCollection',
  features: [
    {
      geometry: { type: 'Point', coordinates: [6.037727, 46.118376] },
      properties: { label: '128 Chemin Vy Darri 74580 Viry', score: 0.954, housenumber: '128', id: '74309_0950_00128', name: '128 Chemin Vy Darri', postcode: '74580', city: 'Viry', type: 'housenumber', street: 'Chemin Vy Darri' },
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
    const [viry, ...rest] = fromGeopf(GEOPF);
    expect(viry).toMatchObject({ label: '128 Chemin Vy Darri, 74580 Viry', street: '128 Chemin Vy Darri', postalCode: '74580', city: 'Viry', country: 'FR' });
    expect(viry.point).toEqual({ lat: 46.118376, lng: 6.037727 });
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
    expect(mergeSuggestions('128 chemin vy darri 74580', fr, ch, 'CH').map((s) => s.country)).toEqual(['FR']);
    expect(mergeSuggestions('rue de geneve 1003', fr, ch, 'FR')[0].country).toBe('CH');
    // equally good matches: the device's country first
    expect(mergeSuggestions('xyzw', fr, ch, 'FR')[0].country).toBe('FR');
    expect(mergeSuggestions('xyzw', fr, ch, 'CH')[0].country).toBe('CH');
  });

  it('puts the best match first, whatever the country (real case: Rue de Lausanne 11, Genève)', () => {
    const rouen = { id: 'fr:1', label: 'Rue de Lausanne, 76000 Rouen', street: 'Rue de Lausanne', postalCode: '76000', city: 'Rouen', country: 'FR' as const, point: { lat: 49.45, lng: 1.12 } };
    const geneve = { id: 'ch:1', label: 'Rue de Lausanne 11, 1201 Genève', street: 'Rue de Lausanne 11', postalCode: '1201', city: 'Genève', country: 'CH' as const, point: { lat: 46.21, lng: 6.14 } };
    expect(mergeSuggestions('Rue de Lausanne 11 Gen', [rouen], [geneve], 'FR')[0].city).toBe('Genève');
    expect(matchScore('128 Chemin Vy Darri', '128 Chemin Vy Darri, 74580 Viry')).toBe(1);
    expect(matchScore('128 Chemin Vy Darri', 'Chemin de Béranges 128, 1814 La Tour-de-Peilz')).toBeLessThan(1);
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
