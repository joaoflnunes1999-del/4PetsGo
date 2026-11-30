import type { ServiceType, SitterProfile, SizeCategory } from '@/domain/types';

import { averageRecentPrice } from './averagePrice';

/** Filters for the search map (owner-side). Undefined / false = not applied. */
export type MapFilters = {
  /** Max distance from the search centre, km. */
  maxKm?: number;
  /** Minimum average rating (4, 4.5). */
  minRating?: number;
  /** Max average price of recent stays, cents (per night / visit / walk). */
  maxAvgCents?: number;
  verifiedOnly?: boolean;
  /** Boarding: the sitter has a garden. */
  garden?: boolean;
  /** Boarding: no animal living at the sitter's home. */
  noResidentPets?: boolean;
  favoritesOnly?: boolean;
};

export const DISTANCE_CHOICES = [2, 5, 10, 20] as const;
export const RATING_CHOICES = [4, 4.5] as const;
/** Price ceilings in major units (€ or CHF). */
export const PRICE_CHOICES = [20, 30, 40, 60] as const;

export const hasResidentPets = (s: SitterProfile) => !!s.home?.residentAnimals && !/^aucun/i.test(s.home.residentAnimals.trim());

type Ctx = { service: ServiceType; size?: SizeCategory; favorites: string[] };

/** Keeps the sitters matching every active filter. Sitters without a price history pass the price filter. */
export function applyMapFilters<T extends { sitter: SitterProfile; distanceKm: number }>(items: T[], f: MapFilters, ctx: Ctx): T[] {
  return items.filter(({ sitter: s, distanceKm }) => {
    if (f.maxKm != null && distanceKm > f.maxKm) return false;
    if (f.minRating != null && (s.rating ?? 0) < f.minRating) return false;
    if (f.verifiedOnly && !s.identityVerified) return false;
    if (f.favoritesOnly && !ctx.favorites.includes(s.id)) return false;
    if (ctx.service === 'boarding') {
      if (f.garden && (!s.home || s.home.garden === 'none')) return false;
      if (f.noResidentPets && hasResidentPets(s)) return false;
    }
    if (f.maxAvgCents != null && ctx.size) {
      const avg = averageRecentPrice(s, ctx.service, ctx.size);
      if (avg != null && avg > f.maxAvgCents) return false;
    }
    return true;
  });
}

/** Number of active filters (badge on the filter button). */
export function activeFilterCount(f: MapFilters): number {
  return [f.maxKm != null, f.minRating != null, f.maxAvgCents != null, f.verifiedOnly, f.garden, f.noResidentPets, f.favoritesOnly].filter(Boolean)
    .length;
}
