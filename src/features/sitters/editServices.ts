import type { ServiceType, SitterService } from '@/domain/types';

export const SERVICE_ORDER: ServiceType[] = ['boarding', 'homeVisits', 'dogWalking'];

/**
 * The Pet Sitter's services after editing them in the profile editor (founder's request, 10/12/2026: stop or start
 * home visits or walks). A service kept stays as it was; a daily service turned on takes the rates of the other one
 * (none: the 4PetsGo minimum, as when the rates are left empty at sign-up); walks take the price typed.
 */
export function editedServices(current: SitterService[], selected: ServiceType[], walkCents: number): SitterService[] {
  const daily = current.find((s) => s.type === 'boarding' || s.type === 'homeVisits')?.dailyRates;
  return SERVICE_ORDER.filter((t) => selected.includes(t)).map((type) => {
    const kept = current.find((s) => s.type === type);
    if (type === 'dogWalking') return { ...(kept ?? { type, walkDurationsMin: [30, 60], maxDogs: 2 }), type, walkPrice: walkCents };
    return kept ?? { type, dailyRates: daily ? { ...daily } : {} };
  });
}

/** What still blocks « Enregistrer »: no service left, or walks without a valid price. */
export function servicesError(selected: ServiceType[], walkCents: number): string | undefined {
  if (!selected.length) return 'Choisissez au moins un service.';
  if (selected.includes('dogWalking') && !(Number.isFinite(walkCents) && walkCents > 0)) return 'Indiquez le prix d’une promenade.';
  return undefined;
}
