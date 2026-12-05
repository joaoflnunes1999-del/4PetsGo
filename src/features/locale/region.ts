import type { Country } from '@/domain/types';

import { OPEN_COUNTRY_CODES, servedCountry } from './countries';

/**
 * Country the app starts from, read from the device's region setting (no location permission needed): an open
 * country (Liechtenstein → Switzerland, Monaco → France), anywhere else the first open country (France).
 */
export function countryFromRegion(region?: string | null, open: readonly Country[] = OPEN_COUNTRY_CODES): Country {
  const c = servedCountry(region);
  return c && open.includes(c) ? c : open[0];
}

/** The device's country first, then the other open countries. */
export function countriesFor(region?: string | null, open: readonly Country[] = OPEN_COUNTRY_CODES): Country[] {
  return [...new Set<Country>([countryFromRegion(region, open), ...open])];
}
