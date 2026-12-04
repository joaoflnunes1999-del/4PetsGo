import { geoLanguage } from '../geoLanguage';

describe('geoLanguage', () => {
  it('follows the canton in Switzerland', () => {
    expect(geoLanguage('CH', 'TI', 'it-CH,it;q=0.9')).toBe('it');
    expect(geoLanguage('CH', 'VD', 'fr-CH,fr;q=0.9')).toBe('fr');
    expect(geoLanguage('CH', 'GE', 'fr')).toBe('fr');
    expect(geoLanguage('CH', 'ZH', 'de-CH,de;q=0.9,en;q=0.8')).toBe('de');
    expect(geoLanguage('CH', 'TI', '')).toBe('it');
    expect(geoLanguage('CH', 'BE', 'de-CH')).toBe('de');
  });

  it('gives the country language', () => {
    expect(geoLanguage('PT', 'LI', 'pt-PT,pt;q=0.9')).toBe('pt');
    expect(geoLanguage('FR', 'ARA', 'fr-FR,fr;q=0.9,en;q=0.8')).toBe('fr');
    expect(geoLanguage('ES', 'MD', 'es-ES')).toBe('es');
    expect(geoLanguage('BE', 'VAN', 'nl-BE,nl;q=0.9,fr;q=0.8')).toBe('nl');
    expect(geoLanguage('BE', 'WLG', 'fr-BE')).toBe('fr');
    expect(geoLanguage('CA', 'QC', 'fr-CA')).toBe('fr');
    expect(geoLanguage('PT', undefined, null)).toBe('pt');
  });

  it('lets the browser win when it does not read the local language', () => {
    expect(geoLanguage('CH', 'GE', 'pt-PT,pt;q=0.9')).toBe('pt'); // a Portuguese family in Geneva
    expect(geoLanguage('CH', 'TI', 'en-GB,en;q=0.9')).toBe('en'); // a tourist in Lugano
    expect(geoLanguage('FR', 'IDF', 'ja-JP,en;q=0.5')).toBe('en'); // first language we have
    expect(geoLanguage('FR', 'IDF', 'ja-JP')).toBe('fr'); // none of ours: the place decides
  });

  it('elsewhere: the browser, else English', () => {
    expect(geoLanguage('JP', '13', 'ja-JP,de;q=0.4')).toBe('de');
    expect(geoLanguage('JP', '13', 'ja-JP')).toBe('en');
    expect(geoLanguage(undefined, undefined, undefined)).toBe('en');
  });
});
