import { addressFromPlace, addressFromRow, addressLine, addressRow } from '../memberAddress';

describe('member address', () => {
  const loc = { town: undefined as string | undefined };
  it('takes a complete address from the picker', () => {
    const a = addressFromPlace({ address: { country: 'FR', street: ' 5 Avenue Anatole France ', postalCode: '75007', city: 'Paris' }, location: loc });
    expect(a).toEqual({ street: '5 Avenue Anatole France', postalCode: '75007', town: 'Paris', country: 'FR' });
    expect(addressLine(a!)).toBe('5 Avenue Anatole France, 75007 Paris');
  });
  it('uses the town of the position when the address has none', () => {
    expect(addressFromPlace({ address: { country: 'FR', street: '12 rue des Lilas', postalCode: '74580' }, location: { town: 'Viry' } })?.town).toBe('Viry');
  });
  it('refuses a postal code alone, or no town', () => {
    expect(addressFromPlace({ address: { country: 'FR', postalCode: '75011', city: 'Paris' }, location: loc })).toBeUndefined();
    expect(addressFromPlace({ address: { country: 'FR', street: '12 rue des Lilas', postalCode: '75011' }, location: loc })).toBeUndefined();
    expect(addressFromPlace(undefined)).toBeUndefined();
  });
  it('maps to and from the server row', () => {
    const a = { street: '12 rue des Lilas', postalCode: '75011', town: 'Paris', country: 'FR' as const };
    const row = addressRow('u1', a);
    expect(row).toEqual({ member_id: 'u1', street: '12 rue des Lilas', postal_code: '75011', town: 'Paris', country: 'FR' });
    expect(addressFromRow(row)).toEqual(a);
    expect(addressFromRow(null)).toBeUndefined();
  });
});
