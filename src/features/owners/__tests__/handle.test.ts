import { handleSlug, ownerHandle, petHandle } from '../handle';

describe('handles', () => {
  it('builds the owner handle from the first name', () => {
    expect(ownerHandle('Julie', 77)).toBe('julie77');
    expect(ownerHandle('Zoé-Anne', 5)).toBe('zoeanne10');
    expect(ownerHandle('  ', 120)).toBe('membre99');
  });
  it('builds the pet handle as @Name.owner', () => {
    expect(petHandle('Pistache', 'julie77')).toBe('@Pistache.julie77');
    expect(petHandle('rémi le chat', '@julie77')).toBe('@Remilechat.julie77');
    expect(petHandle('🐶', 'julie77')).toBe('@Animal.julie77');
  });
  it('keeps only lower-case letters and digits', () => {
    expect(handleSlug("L'Écho 2")).toBe('lecho2');
  });
});
