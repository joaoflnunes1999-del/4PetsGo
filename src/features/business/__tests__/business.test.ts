import { businessCountryFor, businessNumber, formatBusinessNumber, isValidBusinessNumber, isValidIde, isValidSiret } from '../business';

describe('business numbers', () => {
  it('checks a SIRET with Luhn, and La Poste with its own rule', () => {
    expect(isValidSiret('982 770 919 00016')).toBe(true);
    expect(isValidSiret('98277091900017')).toBe(false);
    expect(isValidSiret('9827709190001')).toBe(false);
    expect(isValidSiret('35600000000001')).toBe(true);
    expect(isValidSiret('35600000000002')).toBe(false);
  });

  it('checks a Swiss IDE with its modulo 11 digit', () => {
    expect(isValidIde('CHE-116.281.710')).toBe(true);
    expect(isValidIde('che116281710')).toBe(true);
    expect(isValidIde('CHE-116.281.711')).toBe(false);
    expect(isValidIde('CHE-105.805.080')).toBe(false);
  });

  it('formats and normalises the number for the country', () => {
    expect(formatBusinessNumber('FR', '98277091900016')).toBe('982 770 919 00016');
    expect(formatBusinessNumber('CH', '116281710')).toBe('CHE-116.281.710');
    expect(businessNumber('CH', 'CHE-116.281.710')).toBe('116281710');
    expect(isValidBusinessNumber('FR', '982 770 919 00016')).toBe(true);
    expect(businessCountryFor('LI')).toBe('CH');
    expect(businessCountryFor('FR')).toBe('FR');
  });
});
