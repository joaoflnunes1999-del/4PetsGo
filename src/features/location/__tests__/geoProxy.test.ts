import { searchUrls, reverseUrls } from '@/features/location/addressSearch';
import { geoBase, geoProxied, geoUpstream } from '@/features/location/geoProxy';
import { postalTownUrl } from '@/features/location/postalTown';

const through = (u: string) => geoUpstream(`https://4petsgo.com${geoProxied(u, '')}`);

describe('geoProxy', () => {
  it('lets every directory address of the app through, unchanged', () => {
    const s = searchUrls('5 avenue Anatole France Paris', 'DE')!;
    const r = reverseUrls({ lat: 46.1, lng: 6.0 });
    for (const u of [s.fr, s.ch, s.eu, r.fr, r.ch, r.eu, postalTownUrl('74580', 'FR'), postalTownUrl('1003', 'CH'), postalTownUrl('10115', 'DE')]) {
      expect(through(u)).toBe(new URL(u).toString());
    }
  });

  it('refuses any other address', () => {
    expect(through('https://evil.example/geocodage/search?q=x')).toBeUndefined();
    expect(through('http://data.geopf.fr/geocodage/search?q=x')).toBeUndefined();
    expect(through('https://data.geopf.fr/wfs/ows?x')).toBeUndefined();
    expect(through('https://data.geopf.fr:8443/geocodage/search?q=x')).toBeUndefined();
    expect(through('https://user@photon.komoot.io/api/?q=x')).toBeUndefined();
    expect(geoUpstream('https://4petsgo.com/api/other?u=https%3A%2F%2Fphoton.komoot.io%2Fapi%2F')).toBeUndefined();
    expect(geoUpstream('https://4petsgo.com/api/geo')).toBeUndefined();
    expect(geoUpstream('https://4petsgo.com/api/geo?u=not%20a%20url')).toBeUndefined();
  });

  it('asks its own origin on our domains, 4petsgo.com elsewhere', () => {
    expect(geoBase('4petsgo.com')).toBe('');
    expect(geoBase('www.4petsgo.app')).toBe('');
    expect(geoBase('localhost')).toBe('https://4petsgo.com');
    expect(geoBase('not4petsgo.com')).toBe('https://4petsgo.com');
    expect(geoBase(undefined)).toBe('https://4petsgo.com');
  });
});
