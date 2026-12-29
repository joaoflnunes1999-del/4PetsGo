import { BUSINESS_COUNTRIES, businessCountryFor, businessKind, businessNumber, businessNumberComplete, formatBusinessNumber, isValidBusinessNumber, isValidIde, isValidSiret } from '../business';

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

describe('VAT numbers of the other EU countries (VIES)', () => {
  it('knows which register checks a business, and where there is none', () => {
    expect(businessKind('FR')).toBe('siret');
    expect(businessKind('LI')).toBe('ide');
    expect(businessKind('PT')).toBe('vat');
    expect(businessKind('GB')).toBeNull();
    expect(businessKind('MC')).toBeNull();
    expect(BUSINESS_COUNTRIES).toHaveLength(28);
  });

  it('keeps the number without its prefix, and checks its format', () => {
    expect(businessNumber('PT', 'PT 516 123 456')).toBe('516123456');
    expect(businessNumber('GR', 'EL123456789')).toBe('123456789');
    expect(formatBusinessNumber('GR', '123456789')).toBe('EL 123456789');
    expect(isValidBusinessNumber('DE', 'DE 811 569 869')).toBe(true);
    expect(isValidBusinessNumber('DE', '81156986')).toBe(false);
    expect(isValidBusinessNumber('NL', 'NL123456789B01')).toBe(true);
    expect(isValidBusinessNumber('AT', '12345678')).toBe(false);
    expect(businessNumberComplete('PT', '5161')).toBe(false);
    expect(businessCountryFor('PT')).toBe('PT');
  });
});
