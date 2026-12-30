import { highlight } from '../highlight';

describe('highlight', () => {
  it('splits the name around the letters found, accents and case ignored', () => {
    expect(highlight('@Inès41', 'ines')).toEqual([
      { text: '@', hit: false },
      { text: 'Inès', hit: true },
      { text: '41', hit: false },
    ]);
  });
  it('ignores a leading @ in the query', () => {
    expect(highlight('@Julie_Lyon', '@lyon')).toEqual([
      { text: '@Julie_', hit: false },
      { text: 'Lyon', hit: true },
    ]);
  });
  it('keeps the whole name dark without a query, grey without a match', () => {
    expect(highlight('@Marc', '')).toEqual([{ text: '@Marc', hit: true }]);
    expect(highlight('@Marc', 'zz')).toEqual([{ text: '@Marc', hit: false }]);
  });
});
