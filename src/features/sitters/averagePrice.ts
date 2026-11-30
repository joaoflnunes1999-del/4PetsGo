import type { ServiceType, SitterProfile, SizeCategory } from '@/domain/types';

/** How many of the latest stays count towards the average. */
export const AVERAGE_WINDOW = 10;

/**
 * Average unit price of the sitter's latest stays for the same service and the same type of animal
 * (founder's request, 30/11/2026), rounded to 10 cents. Undefined when there is no such stay yet.
 */
export function averageRecentPrice(sitter: SitterProfile, service: ServiceType, size: SizeCategory): number | undefined {
  const stays = (sitter.recentStays ?? [])
    .filter((s) => s.service === service && s.size === size)
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt))
    .slice(0, AVERAGE_WINDOW);
  if (!stays.length) return undefined;
  const avg = stays.reduce((sum, s) => sum + s.unitPriceCents, 0) / stays.length;
  return Math.round(avg / 10) * 10;
}

/** Unit shown after the average price. */
export const PRICE_UNIT: Record<ServiceType, string> = {
  boarding: 'nuit',
  homeVisits: 'visite',
  dogWalking: 'promenade',
};
