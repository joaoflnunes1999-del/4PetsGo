import { DE } from '../de';
import { EN } from '../en';
import { ES } from '../es';
import { IT } from '../it';
import { NL } from '../nl';
import { PT } from '../pt';
import { convertDates, languageFromCode, languageFromQuery, translate } from '../translate';

const ALL = { pt: PT, en: EN, es: ES, de: DE, nl: NL, it: IT };

describe('every language has every interface sentence', () => {
  const keys = Object.keys(PT).sort();
  it.each(Object.entries(ALL))('%s has the same keys as Portuguese, none empty', (_, dict) => {
    expect(Object.keys(dict).sort()).toEqual(keys);
    expect(Object.values(dict).filter((v) => !v.trim())).toEqual([]);
  });
  it.each(Object.entries(ALL))('%s never uses a value the French sentence does not have', (_, dict) => {
    const bad = Object.entries(dict).filter(([k, v]) => [...v.matchAll(/\{(\d+)/g)].some((m) => !k.includes(`{${m[1]}}`)));
    expect(bad).toEqual([]);
  });
  // « Plus » is the name of the subscription: never translated (founder's request of 31/12/2026).
  it.each(Object.entries(ALL))('%s keeps the name « 4PetsGo Plus » and « Pet Sitter Plus »', (_, dict) => {
    const named = (t: string) => (t.match(/(4PetsGo|Pet Sitters?|à|avec|d’être) Plus\b/g) ?? []).length;
    const bad = Object.entries(dict).filter(([k, v]) => named(k) > (v.match(/\bPlus\b/g) ?? []).length);
    expect(bad).toEqual([]);
  });
});

describe('translations with values and plurals', () => {
  it('English', () => {
    expect(translate('Encore 200 Paw Points pour atteindre Explorer.', 'en', EN)).toBe('200 more Paw Points to reach Explorer.');
    expect(translate('3 jours', 'en', EN)).toBe('3 days');
    expect(translate('1 jour', 'en', EN)).toBe('1 day');
    expect(translate('(1 avis)', 'en', EN)).toBe('(1 review)');
    expect(translate('(40 avis)', 'en', EN)).toBe('(40 reviews)');
  });
  it('German', () => {
    expect(translate('3 jours', 'de', DE)).toBe('3 Tage');
    expect(translate('52 missions réalisées', 'de', DE)).toBe('52 Aufträge erledigt');
    expect(translate('1 mission réalisée', 'de', DE)).toBe('1 Auftrag erledigt');
  });
  it('Spanish and Dutch', () => {
    expect(translate('Envoyer à 2 Pet Sitters', 'es', ES)).toBe('Enviar a 2 Pet Sitters');
    expect(translate('2 propositions', 'nl', NL)).toBe('2 voorstellen');
    expect(translate('1 proposition', 'nl', NL)).toBe('1 voorstel');
  });
});

describe('dates and device language', () => {
  it('converts French dates in each language', () => {
    expect(convertDates('mar. 22 déc. → lun. 28 déc.', 'en')).toBe('Tue 22 Dec → Mon 28 Dec');
    expect(convertDates('mar. 22 déc.', 'de')).toBe('Di., 22. Dez.');
    expect(convertDates('22 déc. · 14:05', 'de')).toBe('22. Dez. · 14:05');
    expect(convertDates('novembre 2026', 'es')).toBe('noviembre de 2026');
    expect(convertDates('novembre 2026', 'nl')).toBe('november 2026');
    expect(convertDates('mar. 22 déc.', 'it')).toBe('mar 22 dic');
    expect(convertDates('novembre 2026', 'it')).toBe('novembre 2026');
    expect(convertDates('mer. 3 juin', 'es')).toBe('mié. 3 jun.');
    expect(convertDates('mar. 22 déc.', 'fr')).toBe('mar. 22 déc.');
  });
  it('follows the device language when the app has it', () => {
    expect(languageFromCode('de')).toBe('de');
    expect(languageFromCode('NL')).toBe('nl');
    expect(languageFromCode('it')).toBe('it');
    expect(languageFromCode('en-GB')).toBe('en');
    expect(languageFromCode('ja')).toBe('fr');
    expect(languageFromCode(undefined)).toBe('fr');
  });
  it('reads the language a website link asks for', () => {
    expect(languageFromQuery('?lang=de')).toBe('de');
    expect(languageFromQuery('?signin=1&lang=NL')).toBe('nl');
    expect(languageFromQuery('?lang=it')).toBe('it');
    expect(languageFromQuery('?lang=ja')).toBeUndefined();
    expect(languageFromQuery('?signin=1')).toBeUndefined();
  });
});
