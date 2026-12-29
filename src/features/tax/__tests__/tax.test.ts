import { normalizeTin, taxNeeded, tinComplete, tinEnding, tinExample, tinName } from '../tax';

describe('tax number (DAC7)', () => {
  it('is asked to Pet Sitters living in the EU only', () => {
    expect(taxNeeded('PT')).toBe(true);
    expect(taxNeeded('FR')).toBe(true);
    expect(taxNeeded('CH')).toBe(false);
    expect(taxNeeded('GB')).toBe(false);
    expect(taxNeeded(undefined)).toBe(false);
  });

  it('names the number of the country, with a generic name elsewhere', () => {
    expect(tinName('DE')).toBe('Steuer-ID');
    expect(tinName('SK')).toBe('Numéro d’identification fiscale');
    expect(tinExample('PT')).toBe('123 456 789');
    expect(tinExample('SK')).toBeUndefined();
  });

  it('keeps letters and digits, and only the ending', () => {
    expect(normalizeTin(' rssmra85-t10 a562s ')).toBe('RSSMRA85T10A562S');
    expect(tinComplete('12 3')).toBe(false);
    expect(tinEnding('123 456 789')).toBe('789');
  });
});
