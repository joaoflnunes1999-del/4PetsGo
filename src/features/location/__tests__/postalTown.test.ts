import geoadmin1003 from './fixtures/geoadmin-zip-1003.json';
import geoadmin9490 from './fixtures/geoadmin-zip-9490.json';
import geopf74160 from './fixtures/geopf-postcode-74160.json';
import geopf74580 from './fixtures/geopf-postcode-74580.json';
import { postalTownUrl, townFromGeoAdmin, townFromGeopf } from '../postalTown';

describe('town of a postal code (real directory answers)', () => {
  it('reads the French town, the most populated when the code is shared', () => {
    expect(townFromGeopf(geopf74580, '74580')).toEqual({ town: 'Viry', point: { lat: 46.123037, lng: 6.033171 } });
    expect(townFromGeopf(geopf74160, '74160')?.town).toBe('Saint-Julien-en-Genevois');
    expect(townFromGeopf(geopf74160, '75011')).toBeUndefined();
    expect(townFromGeopf(null, '74580')).toBeUndefined();
  });

  it('reads the Swiss and Liechtenstein town', () => {
    expect(townFromGeoAdmin(geoadmin1003, '1003')?.town).toBe('Lausanne');
    expect(townFromGeoAdmin(geoadmin1003, '1003')?.point?.lat).toBeCloseTo(46.52, 2);
    expect(townFromGeoAdmin(geoadmin9490, '9490')?.town).toBe('Vaduz');
    expect(townFromGeoAdmin(geoadmin1003, '1204')).toBeUndefined();
  });

  it('asks the right directory', () => {
    expect(postalTownUrl('74580', 'FR')).toContain('data.geopf.fr');
    expect(postalTownUrl('1003', 'CH')).toContain('api3.geo.admin.ch');
  });
});
