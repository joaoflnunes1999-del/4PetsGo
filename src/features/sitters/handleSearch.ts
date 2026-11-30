import type { SitterProfile } from '@/domain/types';

import { handleSlug } from '@/features/owners/handle';

/**
 * Home-screen search by username, whatever the case: "@ines", "INES41" or "ines" all match "Ines41".
 * Matches at the start of the handle rank first; at most `limit` results.
 */
export function searchSittersByHandle(sitters: SitterProfile[], query: string, limit = 8): SitterProfile[] {
  const q = handleSlug(query.replace(/^@/, ''));
  if (!q) return [];
  return sitters
    .filter((s) => s.handle.toLowerCase().includes(q))
    .sort((a, b) => {
      const [x, y] = [a.handle.toLowerCase(), b.handle.toLowerCase()];
      return Number(y.startsWith(q)) - Number(x.startsWith(q)) || x.localeCompare(y);
    })
    .slice(0, limit);
}
