import type { Country } from '@/domain/types';

/** Regions served from each country (Liechtenstein uses the Swiss franc; Monaco uses the euro). */
const CH_REGIONS = new Set(['CH', 'LI']);

/**
 * Country the app starts from, read from the device's region setting (no location permission needed).
 * 4PetsGo serves France and Switzerland only: any other region falls back to France (EUR).
 */
export function countryFromRegion(region?: string | null): Country {
  return region && CH_REGIONS.has(region.toUpperCase()) ? 'CH' : 'FR';
}

/** Countries ordered so the device's country comes first. */
export function countriesFor(region?: string | null): Country[] {
  return countryFromRegion(region) === 'CH' ? ['CH', 'FR'] : ['FR', 'CH'];
}
