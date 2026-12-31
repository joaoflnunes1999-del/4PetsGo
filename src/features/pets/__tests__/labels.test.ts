import { petDetails } from '../labels';

describe('petDetails', () => {
  it('gives the breed and the weight', () => {
    expect(petDetails('Labrador', 28)).toBe('Labrador, 28 kg');
  });
  it('writes a decimal weight with a comma', () => {
    expect(petDetails('Beagle', 12.5)).toBe('Beagle, 12,5 kg');
  });
  it('gives the breed alone without a weight', () => {
    expect(petDetails('Perruche')).toBe('Perruche');
    expect(petDetails('Perruche', 0)).toBe('Perruche');
  });
});
