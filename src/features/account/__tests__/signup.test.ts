import { uniqueHandle } from '@/features/owners/handle';

import { ageOn, birthDateError, defaultDialIso, dialFor, phoneExample, formatBirthInput, handleStatus, parseBirthDate, passwordError, seededRandom, toE164, isE164, splitPhone, phoneValue } from '../signup';

const NOW = new Date('2026-12-01T12:00:00Z');

describe('birth date', () => {
  it('adds the slashes by itself', () => {
    expect(formatBirthInput('1')).toBe('1');
    expect(formatBirthInput('150')).toBe('15/0');
    expect(formatBirthInput('15031990')).toBe('15/03/1990');
    expect(formatBirthInput('15/03/19905')).toBe('15/03/1990');
    expect(formatBirthInput('ab15c')).toBe('15');
  });
  it('checks the date and the minimum age', () => {
    expect(parseBirthDate('31/02/1990', NOW)).toBeUndefined();
    expect(parseBirthDate('15/03/1990', NOW)).toBe('1990-03-15');
    expect(ageOn('2008-12-02', NOW)).toBe(17);
    expect(ageOn('2008-12-01', NOW)).toBe(18);
    expect(birthDateError('01/12/20', NOW)).toBeUndefined(); // still typing
    expect(birthDateError('02/12/2008', NOW)).toBe('Vous devez avoir au moins 18 ans');
    expect(birthDateError('01/12/2008', NOW)).toBeUndefined();
    expect(birthDateError('31/02/1990', NOW)).toBe('Date invalide');
  });
});

describe('phone', () => {
  it('builds E.164 numbers per country', () => {
    expect(toE164(dialFor('FR'), '06 12 34 56 78')).toBe('+33612345678');
    expect(toE164(dialFor('FR'), '612345678')).toBe('+33612345678');
    expect(toE164(dialFor('FR'), '0612')).toBeUndefined();
    expect(toE164(dialFor('CH'), '079 123 45 67')).toBe('+41791234567');
    expect(toE164(dialFor('IT'), '06 1234 5678')).toBe('+390612345678'); // Italian numbers keep their 0
  });
});

describe('password', () => {
  it('needs 8 characters with a letter and a digit', () => {
    expect(passwordError('')).toBeUndefined();
    expect(passwordError('abc12')).toBeDefined();
    expect(passwordError('abcdefgh')).toBeDefined();
    expect(passwordError('abcdefg1')).toBeUndefined();
  });
});

describe('username at sign-up', () => {
  it('tells free, taken (any case) and invalid names apart', () => {
    expect(handleStatus('', [])).toBe('empty');
    expect(handleStatus('@Ines41', ['ines41'])).toBe('taken');
    expect(handleStatus('Alex29', ['Ines41'])).toBe('free');
    expect(handleStatus('1alex', [])).toBe('invalid');
    expect(handleStatus('al', [])).toBe('invalid');
    expect(handleStatus('alex.29', [])).toBe('invalid');
  });
  it('suggests the same free name while the first name stays the same', () => {
    const a = uniqueHandle('Alex', ['Ines41'], seededRandom(0.42));
    const b = uniqueHandle('Alex', ['Ines41'], seededRandom(0.42));
    expect(a).toBe(b);
    expect(a).toMatch(/^Alex\d{2}$/);
  });
});

describe('default dialling code', () => {
  it('follows the address, then the visitor\'s country, then the language', () => {
    expect(defaultDialIso({ addressCountry: 'CH', geoCountry: 'PT', language: 'pt' })).toBe('CH');
    expect(defaultDialIso({ geoCountry: 'PT', language: 'fr' })).toBe('PT');
    expect(defaultDialIso({ geoCountry: 'US', language: 'pt' })).toBe('PT');
    expect(defaultDialIso({ language: 'fr' })).toBe('FR');
    expect(defaultDialIso({ language: 'de' })).toBe('DE');
    expect(defaultDialIso({ language: 'en' })).toBe('GB');
  });
  it('gives a number of that country as a hint', () => {
    expect(phoneExample(dialFor('PT'))).toBe('912 345 678');
    expect(phoneExample(dialFor('FR'))).toBe('6 12 34 56 78');
    expect(phoneExample(dialFor('DK'))).toBe('12 34 56 78');
    for (const iso of ['FR', 'CH', 'PT', 'DE', 'IT', 'ES', 'GB', 'NL', 'BE']) {
      const c = dialFor(iso);
      expect(c.lengths).toContain(phoneExample(c).replace(/\D/g, '').length);
    }
  });
});

describe('phones with a dialling code', () => {
  it('recognises E.164 numbers', () => {
    expect(isE164('+33612345678')).toBe(true);
    expect(isE164('06 12 34 56 78')).toBe(false);
    expect(isE164('+33 6')).toBe(false);
  });
  it('splits a stored number into its country and national part', () => {
    expect(splitPhone('+41791234567', 'FR')).toEqual({ iso: 'CH', national: '791234567' });
    expect(splitPhone('+352628123456', 'FR')).toEqual({ iso: 'LU', national: '628123456' });
    expect(splitPhone('04 50 00 00 00', 'FR')).toEqual({ iso: 'FR', national: '04 50 00 00 00' });
    expect(splitPhone('', 'CH')).toEqual({ iso: 'CH', national: '' });
  });
  it('stores what is typed in E.164, or as typed with its code when it does not fit', () => {
    expect(phoneValue(dialFor('FR'), '04 50 00 00 00')).toBe('+33450000000');
    expect(phoneValue(dialFor('FR'), '0612')).toBe('+33 0612');
    expect(phoneValue(dialFor('FR'), '  ')).toBe('');
  });
});
