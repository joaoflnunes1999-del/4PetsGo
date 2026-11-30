import { uniqueHandle } from '@/features/owners/handle';

import { ageOn, birthDateError, dialFor, formatBirthInput, handleStatus, parseBirthDate, passwordError, seededRandom, toE164 } from '../signup';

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
