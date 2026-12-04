import type { Country } from '@/domain/types';

import { servedCountry } from './countries';

/**
 * Country the app starts from, read from the device's region setting (no location permission needed): a served
 * country (Liechtenstein → Switzerland, Monaco → France), anywhere else France.
 */
export function countryFromRegion(region?: string | null): Country {
  return servedCountry(region) ?? 'FR';
}

/** The device's country first, then France and Switzerland. */
export function countriesFor(region?: string | null): Country[] {
  return [...new Set<Country>([countryFromRegion(region), 'FR', 'CH'])];
}
