import { DOHERTY_MS, prefetchable, showProgress } from '../doherty';

describe('Doherty threshold', () => {
  it('shows progress only after 400 ms of waiting', () => {
    expect(DOHERTY_MS).toBe(400);
    expect(showProgress(undefined, 5000)).toBe(false);
    expect(showProgress(1000, 1399)).toBe(false);
    expect(showProgress(1000, 1400)).toBe(true);
  });

  it('prefetches remote images once, up to a limit', () => {
    const a = 'https://x.supabase.co/a.jpg';
    expect(prefetchable([a, a, undefined, null, 'file:///local.jpg', 'http://b/c.png'])).toEqual([a, 'http://b/c.png']);
    expect(prefetchable(Array.from({ length: 20 }, (_, i) => `https://h/${i}.jpg`), 3)).toHaveLength(3);
  });
});
