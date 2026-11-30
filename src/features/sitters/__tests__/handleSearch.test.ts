import { DEMO_SITTERS } from '../demoSitters';
import { searchSittersByHandle } from '../handleSearch';

describe('search sitters by username', () => {
  it('gives every demo sitter a stable, unique handle', () => {
    const handles = DEMO_SITTERS.map((s) => s.handle.toLowerCase());
    expect(new Set(handles).size).toBe(handles.length);
    expect(DEMO_SITTERS.find((s) => s.id === 'sitter-ines')?.handle).toBe('Ines41');
  });
  it('ignores "@", case and accents', () => {
    for (const q of ['@ines', 'Inès', 'INES41', 'ines4']) {
      expect(searchSittersByHandle(DEMO_SITTERS, q).map((s) => s.id)).toContain('sitter-ines');
    }
  });
  it('returns nothing for an empty query', () => {
    expect(searchSittersByHandle(DEMO_SITTERS, '  @ ')).toEqual([]);
  });
  it('ranks handles that start with the query first', () => {
    const res = searchSittersByHandle(DEMO_SITTERS, 'a');
    const starts = res.map((s) => s.handle.toLowerCase().startsWith('a'));
    const firstNonPrefix = starts.indexOf(false);
    const lastPrefix = starts.lastIndexOf(true);
    if (firstNonPrefix !== -1) expect(lastPrefix).toBeLessThan(firstNonPrefix);
  });
});
