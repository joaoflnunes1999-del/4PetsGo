import { getLocales } from 'expo-localization';

import { countriesFor, countryFromRegion } from '@/features/locale/region';

/** Region from the system settings (Réglages › Général › Langue et région), e.g. "FR" or "CH". */
export function deviceRegion(): string | null {
  try {
    return getLocales()[0]?.regionCode ?? null;
  } catch {
    return null;
  }
}

export const deviceCountry = () => countryFromRegion(deviceRegion());
export const deviceCountries = () => countriesFor(deviceRegion());
