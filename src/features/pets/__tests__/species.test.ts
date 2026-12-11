import { GENERIC_BREED_ID, getBreed, searchBreeds } from '../breeds';
import { SPECIES, acceptedLabel, acceptedSizesFor } from '../species';
import { sizeCategoryFor } from '@/features/pricing/pricing';

describe('more animals (11/12/2026)', () => {
  it('has a generic kind for every species, first in its list', () => {
    for (const sp of SPECIES) {
      expect(getBreed(GENERIC_BREED_ID[sp]).species).toBe(sp);
      expect(searchBreeds(sp, '')[0].id).toBe(GENERIC_BREED_ID[sp]);
    }
  });

  it('finds kinds without accents and falls back by species', () => {
    expect(searchBreeds('rodent', 'cochon').map((b) => b.id)).toContain('rodent-cochon-inde');
    expect(searchBreeds('reptile', 'cameleon').map((b) => b.id)).toContain('reptile-cameleon');
    expect(getBreed('bird-unknown').id).toBe('bird-other');
  });

  it('prices every animal but a dog like a cat', () => {
    expect(sizeCategoryFor('rodent', 2)).toBe('cat');
    expect(sizeCategoryFor('reptile')).toBe('cat');
    expect(sizeCategoryFor('dog', 30)).toBe('dogLarge');
  });

  it('lists what a Pet Sitter accepts in order', () => {
    expect(acceptedLabel(['bird', 'dog'])).toBe('Chiens, Oiseaux');
  });

  it('derives the sizes from the animals accepted', () => {
    expect(acceptedSizesFor(['dog'], ['cat', 'dogSmall'])).toEqual(['dogSmall']);
    expect(acceptedSizesFor(['fish'], ['dogSmall'])).toEqual(['cat']);
    expect(acceptedSizesFor(['dog', 'bird'], ['cat'])).toEqual(['cat', 'dogSmall', 'dogMedium', 'dogLarge', 'dogXL']);
  });
});
