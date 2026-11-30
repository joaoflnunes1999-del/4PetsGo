import { handleBase, handleSlug, ownerHandle, petHandle, uniqueHandle } from '../handle';

describe('usernames', () => {
  it('builds the username from the first name', () => {
    expect(ownerHandle('Julie', 41)).toBe('Julie41');
    expect(ownerHandle('Zoé-Anne', 5)).toBe('Zoeanne10');
    expect(ownerHandle('  ', 120)).toBe('Membre99');
    expect(handleBase('inès')).toBe('Ines');
  });

  it('never gives a name already taken, whatever the case', () => {
    const taken = Array.from({ length: 89 }, (_, i) => `julie${i + 10}`).filter((h) => h !== 'julie42');
    let calls = 0;
    const random = () => (calls++ % 90) / 90; // walks through every two-digit suffix
    const h = uniqueHandle('Julie', ['@Julie41', ...taken], random);
    expect(h).toBe('Julie42');
    const all = Array.from({ length: 90 }, (_, i) => `JULIE${i + 10}`);
    expect(uniqueHandle('Julie', all, () => 0.5)).toMatch(/^Julie\d{3}$/); // three digits once two are used up
  });

  it('builds the pet handle as @Name.Owner', () => {
    expect(petHandle('Pistache', 'Julie77')).toBe('@Pistache.Julie77');
    expect(petHandle('rémi le chat', '@Julie77')).toBe('@Remilechat.Julie77');
    expect(petHandle('🐶', 'Julie77')).toBe('@Animal.Julie77');
  });

  it('keeps only lower-case letters and digits in slugs', () => {
    expect(handleSlug("L'Écho 2")).toBe('lecho2');
  });
});
