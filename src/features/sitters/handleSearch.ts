import type { SitterProfile } from '@/domain/types';

import { handleSlug } from '@/features/owners/handle';

/**
 * Home-screen search by username: "@ines", "Ines41" or "ines" all match "ines41".
 * Matches at the start of the handle rank first; at most `limit` results.
 */
export function searchSittersByHandle(sitters: SitterProfile[], query: string, limit = 8): SitterProfile[] {
  const q = handleSlug(query.replace(/^@/, ''));
  if (!q) return [];
  return sitters
    .filter((s) => s.handle.includes(q))
    .sort((a, b) => Number(b.handle.startsWith(q)) - Number(a.handle.startsWith(q)) || a.handle.localeCompare(b.handle))
    .slice(0, limit);
}
